"""Exercise all development fixtures against a running role-testing backend on 8082."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time

import simulate_players as api
from simulate_full_game import instant, seconds_left
from simulate_role_testing import BASE_URL, DEFAULT_ROOT, scenario_room_settings, validate_plan
from simulator_sessions import SessionStore


SCRIPTS = Path(__file__).resolve().parent
SCENARIOS = SCRIPTS / "role_testing_scenarios"
CUSTOM_SCENARIOS = SCRIPTS / "manual_test_scenarios"


def require(condition, message):
    if not condition:
        raise AssertionError(message)


def verify_informant_report(reports, target_id, nickname, role):
    require(len(reports) == 1, "Expected exactly one Informant report")
    report = reports[0]
    require((report["targetId"], report["targetNickname"], report["role"], report["round"]) ==
            (target_id, nickname, role, 1), "Unexpected Informant target, role or round")


def verify_saved_pair(actual, expected):
    require(actual == expected, "Unexpected Journalist pair after reconnect")


def verify_final_dossier_fields(rows):
    public_fields = {"id", "nickname", "initialRole", "finalRole", "finalTeam", "finalStatus"}
    require(all(set(row) == public_fields for row in rows), "Unexpected final dossier fields")


def wait_for(check, label, seconds=65):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        result = check()
        if result:
            return result
        time.sleep(0.25)
    raise AssertionError(f"Timed out waiting for {label}")


class Game:
    def __init__(self, path, state_dir):
        self.path = path
        self.plan = validate_plan(json.loads(path.read_text(encoding="utf-8")))
        count = len(self.plan["bots"])
        _, created = api.request("", method="POST", data={
            "nickname": self.plan["human"]["nickname"], "maxPlayers": count + 1,
            **scenario_room_settings(self.plan),
        })
        self.room = f"/{created['room']['code']}"
        self.host = created["sessionToken"]
        self.state_dir = state_dir
        self.store = SessionStore(state_dir, BASE_URL, created["room"]["code"])
        self.log = state_dir / (path.stem + ".log")

    @contextmanager
    def simulator(self):
        with self.log.open("a", encoding="utf-8") as output:
            command = [sys.executable, str(SCRIPTS / "simulate_role_testing.py"), "--room", self.room[1:],
                       "--config", str(self.path), "--state-dir", str(self.state_dir)]
            process = subprocess.Popen(command, stdout=output, stderr=subprocess.STDOUT)
            try:
                wait_for(lambda: process.poll() is None and self.fixture_ready(),
                         f"simulator preparation for {self.path.stem}", seconds=15)
                yield process
            finally:
                if process.poll() is None:
                    process.terminate()
                try:
                    process.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait(timeout=5)

    def fixture_ready(self):
        state = self.store.load()
        fixture_dir = Path(os.environ.get("MAFIJA_ROLE_TEST_DIR", DEFAULT_ROOT / "rooms"))
        return state and (fixture_dir / (state["roomId"] + ".json")).is_file()

    def get(self, suffix, token=None):
        return api.request(self.room + suffix, token=token or self.host)[1]

    def post(self, suffix, data=None, expected=(200,)):
        return api.request(self.room + suffix, method="POST", token=self.host, data=data, expected=expected)[1]

    def bots(self):
        return {bot["nickname"]: bot for bot in self.store.load()["bots"]}

    def phase(self, name):
        def check():
            game = self.get("/game/session")["game"]
            return game if game and game["phase"] == name else None
        return wait_for(check, name)

    def action(self, kind, *names):
        state = self.get("/game/night")
        action = next(action for action in state["actions"] if action["actionType"] == kind)
        ids = {target["nickname"]: target["id"] for target in action["availableTargets"]}
        data = {"gameId": state["gameId"], "round": state["round"], "mafiaVotingRound": state["mafiaVotingRound"],
                "actionType": kind, "targetId": ids[names[0]]}
        if len(names) == 2:
            data["secondTargetId"] = ids[names[1]]
        self.post("/game/night/action", data)

    def start(self):
        self.post("/game/start")
        snapshot = self.get("/game/session")
        require(snapshot["privateRole"]["role"] == self.plan["human"]["role"], "Unexpected scenario result")
        game_id = snapshot["game"]["gameId"]
        self.post("/game/ready", {"gameId": game_id})
        self.phase("NIGHT")
        return game_id

    def verify_no_session_leak(self):
        logs = self.log.read_text(encoding="utf-8")
        require(self.host not in logs, 'Unexpected private/session response')
        require(all(bot["token"] not in logs for bot in self.bots().values()), 'Unexpected private/session response')


def check_blocking_scenario(game, number):
    first_action, target, victim = {
        9: ("HYPNOTIZE", "Detective", "Civil"),
        10: ("JAIL", "Civil", None),
        11: ("JAIL", "Hypnotist", None),
        12: ("HYPNOTIZE", "Jailor", "Civil"),
        13: ("JAIL", "Hypnotist", None),
        14: ("JAIL", "Detective", "Civil"),
        15: ("HYPNOTIZE", "Guard", "Civil"),
        16: ("JAIL", "Cleaner", "Civil"),
        17: ("JAIL", "Cleaner", None),
        18: ("HYPNOTIZE", "Journalist", "Civil"),
    }[number]

    def wait_for_runoff(token):
        state = game.get("/game/night", token)
        return state if state["mafiaVotingRound"] == 2 else None

    with game.simulator():
        game.start()
        game.action(first_action, target)
        bots = game.bots()
        if first_action == "HYPNOTIZE":
            game.action("MAFIA_KILL", victim)

        if number == 17:
            runoff = wait_for(lambda: wait_for_runoff(bots["Mafia A"]["token"]), "filtered mafia runoff")
            attack = next(action for action in runoff["actions"] if action["actionType"] == "MAFIA_KILL")
            require({target["nickname"] for target in attack["availableTargets"]} == {"Civil A", "Civil B"}, "Unexpected scenario result")
            jail = game.get("/game/night")["actions"][0]
            require(jail["locked"] is True, "Unexpected scenario result")
            require(jail["selectedTargetId"] == bots["Cleaner"]["id"], "Unexpected scenario result")
            game.post("/game/night/action", {
                "gameId": runoff["gameId"], "round": runoff["round"], "mafiaVotingRound": 2,
                "actionType": "JAIL", "targetId": bots["Mafia A"]["id"],
            }, expected=(409,))
            cleaner = game.get("/game/night", bots["Cleaner"]["token"])
            cleaner_ballot = next(action for action in cleaner["actions"] if action["actionType"] == "MAFIA_KILL")
            require(cleaner["canAct"] and cleaner_ballot["availableTargets"] == attack["availableTargets"],
                    "Jailed mafioso must see the same ballot")
            require("nightAbilityBlocked" not in game.get("/game/day", bots["Cleaner"]["token"]), 'Unexpected private/session response')

        game.phase("DAY_RESULTS")
        result = game.get("/game/night/result")
        eliminated = [player["nickname"] for player in result["eliminatedPlayers"]]
        if number == 17:
            require(len(eliminated) == 1 and eliminated[0] in {"Civil A", "Civil B"}, "Unexpected scenario result")
        else:
            require(eliminated == ([victim] if victim else []), "Unexpected scenario result")
        for field in ("jailor", "hypnotist", "blockedActors", "jailedPlayer", "nightAbilityBlocked"):
            require(field not in result, "Unexpected scenario result")

        notified = {target, "Doctor"} if number == 14 else {target}
        for name, bot in bots.items():
            own_day = game.get("/game/day", bot["token"])
            if name in notified:
                require(own_day["nightAbilityBlocked"] is True, "Unexpected scenario result")
            else:
                require("nightAbilityBlocked" not in own_day, "Unexpected scenario result")
        require("nightAbilityBlocked" not in game.get("/game/day"), "Unexpected scenario result")

        if number in (9, 14):
            api.request(game.room + "/game/night/investigation", token=bots["Detective"]["token"], expected=(404,))
        elif number in (11, 13, 16):
            require(game.get("/game/night/investigation", bots["Detective"]["token"])["mafia"], 'Unexpected private/session response')
        elif number == 18:
            require(game.get("/game/night/journalist-reports", bots["Journalist"]["token"])["reports"] == [], 'Unexpected private/session response')

    game.verify_no_session_leak()
    return game.path.stem


def check_attack_scenario(game, number):
    attacked, eliminated, shield = {
        19: ("Mafia", {"Mafia", "Civil"}, None),
        20: ("Civil", {"Tester"}, None),
        21: ("Civil", set(), None),
        22: ("Doctor", {"Civil", "Doctor"}, True),
        23: ("Civil", {"Guard"}, True),
        24: (None, set(), False),
        25: (None, set(), True),
        26: (None, set(), True),
        27: ("Civil", {"Sheriff", "Civil"}, False),
        28: ("Civil", {"Mafia", "Civil"}, False),
    }[number]

    def verify_morning(expected, round_number=1):
        def resolved():
            status, result = api.request(game.room + "/game/night/result", token=game.host, expected=(200, 409))
            return result if status == 200 and result["round"] == round_number else None

        result = wait_for(resolved, f"night result for round {round_number}")
        names = [player["nickname"] for player in result["eliminatedPlayers"]]
        require(set(names) == expected and len(names) == len(expected), "Unexpected morning eliminations")
        require(set(result) == {"gameId", "round", "eliminatedPlayers", "silencedPlayer"}, "Private attack data exposed")

    with game.simulator():
        game_id = game.start()
        if attacked:
            action = "SHERIFF_ATTACK" if number <= 21 else "SERIAL_ATTACK"
            if number == 19:
                game.action(action, attacked)
                game.post("/game/night/action", {
                    "gameId": game_id, "round": 1, "mafiaVotingRound": 1, "actionType": action, "targetId": None,
                })
                require(game.get("/game/night")["actions"][0]["selectedTargetId"] is None, "Unexpected scenario result")
            game.action(action, attacked)

        verify_morning(eliminated)
        reconnected = game.get("/game/session")
        if shield is not None:
            require(reconnected["privateRole"]["shieldAvailable"] is shield, "Unexpected scenario result")
            other = next(iter(game.bots().values()))
            require("shieldAvailable" not in game.get("/game/session", other["token"])["privateRole"], 'Unexpected private/session response')
            for _ in range(2):
                own_day = game.get("/game/day")
                if shield is False:
                    require(own_day["shieldSpentTonight"] is True, "Unexpected scenario result")
                else:
                    require("shieldSpentTonight" not in own_day, "Unexpected scenario result")
            require("shieldSpentTonight" not in game.get("/game/day", other["token"]), 'Unexpected private/session response')
        if number == 21:
            require(game.get("/game/day")["nightAbilityBlocked"] is True, "Unexpected scenario result")
        if number in (27, 28):
            game.post("/game/day/confirm", {"gameId": game_id, "round": 1})
            game.phase("VOTING")
            game.post("/game/day/vote", {"gameId": game_id, "round": 1, "targetId": None, "skip": True})
            require(game.phase("NIGHT")["round"] == 2, "Unexpected scenario result")
            game.action("SERIAL_ATTACK", "Mafia" if number == 27 else "Sheriff")
            verify_morning({"Mafia", "Tester"} if number == 27 else {"Sheriff"}, round_number=2)
            require("shieldSpentTonight" not in game.get("/game/day"), "Unexpected scenario result")
            game.phase("GAME_OVER")
            result = game.get("/game/result")
            require(result["winner"] == ("DRAW" if number == 27 else "SERIAL_KILLER"), "Unexpected scenario result")
    game.verify_no_session_leak()
    return game.path.stem


def check_executioner_scenario(game, number):
    def secret_snapshot(target_id, role="EXECUTIONER"):
        own = game.get("/game/session")["privateRole"]
        require(own["role"] == role, "Unexpected scenario result")
        require(own.get("executionerTargetId") == target_id, "Unexpected scenario result")

    def vote_skip(game_id):
        game.phase("VOTING")
        game.post("/game/day/vote", {"gameId": game_id, "round": 1, "targetId": None, "skip": True})

    with game.simulator():
        first_id = game.start()
        bots = game.bots()
        target_id = bots["Target"]["id"]
        secret_snapshot(target_id)
        api.request(game.room + "/game/result", token=game.host, expected=(409,))
        require(not game.get("/game/night")["actions"], "Unexpected scenario result")
        for player in bots.values():
            require("executionerTargetId" not in game.get("/game/session", player["token"])["privateRole"], 'Unexpected private/session response')

        def first_result():
            status, result = api.request(game.room + "/game/night/result", token=game.host, expected=(200, 409))
            return result if status == 200 and result["round"] == 1 else None

        result = wait_for(first_result, "first executioner night result")
        require("executionerTargetId" not in result, "Unexpected scenario result")
        deaths = {player["nickname"] for player in result["eliminatedPlayers"]}
        if number in (30, 33):
            require(deaths == {"Target"}, "Unexpected scenario result")
            game.phase("DAY_RESULTS")
            secret_snapshot(None, "JESTER")
            secret_snapshot(None, "JESTER")
            require(game.get("/game/day")["executionerBecameJester"] is True, "Unexpected scenario result")
            require("executionerBecameJester" not in game.get("/game/day", bots["Mafia"]["token"]), 'Unexpected private/session response')
            game.post("/game/day/confirm", {"gameId": first_id, "round": 1})
            vote_skip(first_id)
            expected_winner = "JESTER"
        elif number == 29:
            require(not deaths, "Unexpected scenario result")
            game.phase("DAY_RESULTS")
            secret_snapshot(target_id)
            game.post("/game/day/confirm", {"gameId": first_id, "round": 1})
            vote_skip(first_id)
            expected_winner = "EXECUTIONER"
        else:
            require(deaths == ({"Tester"} if number == 31 else {"Tester", "Target"}), "Unexpected scenario result")
            secret_snapshot(None)
            require("executionerBecameJester" not in game.get("/game/day"), "Unexpected scenario result")
            expected_winner = "MAFIA"

        game.phase("GAME_OVER")
        result = game.get("/game/result")
        require(result["winner"] == expected_winner, "Unexpected Executioner scenario winner")
        require(result["gameId"] == first_id, "Final dossiers belong to a different game")
        verify_final_dossier_fields(result["playerRoles"])
        rows = {row["nickname"]: row for row in result["playerRoles"]}
        require(set(rows) == {"Tester", *bots}, "Unexpected scenario result")
        require(rows["Tester"]["initialRole"] == "EXECUTIONER", "Unexpected scenario result")
        require(rows["Tester"]["finalRole"] == ("JESTER" if number in (30, 33) else "EXECUTIONER"), "Unexpected scenario result")
        require(rows["Tester"]["finalTeam"] == "NEUTRAL", "Unexpected Executioner final team")
        require(rows["Tester"]["finalStatus"] == ("SURVIVED" if number == 29 else "ELIMINATED"),
                "Unexpected Executioner final status")
        require("executionerTargetId" not in result and "executionerBecameJester" not in result, "Unexpected scenario result")
        if number in (29, 30, 33):
            require([player["nickname"] for player in result["winners"]] == ["Tester"], "Unexpected scenario result")

        if number == 33:
            wait_for(lambda: game.get("")["status"] == "FINISHED", "room ready for rematch")
            game.post("/game/reset", {"gameId": first_id})
            require(game.bots() == bots, 'Unexpected private/session response')
            require(game.start() != first_id, "Unexpected scenario result")
            secret_snapshot(target_id)
            api.request(game.room + "/game/result", token=game.host, expected=(409,))
            require("executionerBecameJester" not in game.get("/game/day"), "Unexpected scenario result")
    game.verify_no_session_leak()
    return game.path.stem


def check_resurrection_scenario(game, number):
    def own():
        return game.get("/game/session")["privateRole"]

    def wake(round_number):
        def resolved():
            status, result = api.request(game.room + "/game/night/result", token=game.host, expected=(200, 409))
            return result if status == 200 and result["round"] == round_number else None
        return wait_for(resolved, f"morning round {round_number}")

    def vote_after_morning(game_id, round_number, vote_target=None):
        game.post("/game/day/confirm", {"gameId": game_id, "round": round_number})
        game.phase("VOTING")
        game.post("/game/day/vote", {"gameId": game_id, "round": round_number,
                                    "targetId": vote_target, "skip": vote_target is None})

    def next_night(game_id, round_number):
        vote_after_morning(game_id, round_number)
        require(game.phase("NIGHT")["round"] == round_number + 1, "Unexpected scenario result")

    def verify_revival(expected, round_number):
        result = wake(round_number)
        require([player["nickname"] for player in result.get("revivedPlayers", [])] == expected, "Unexpected scenario result")
        require("priestId" not in result, "Unexpected scenario result")
        return result

    with game.simulator():
        game_id = game.start()
        bots = game.bots()
        if number in (40, 41, 42, 43, 44, 46):
            game.action("MIMIC_TARGET", "Target")
        first = wake(1)

        if number == 39:
            require(own()["mimicTargetId"] in {bot["id"] for bot in bots.values()}, "Unexpected scenario result")
            require(all("mimicTargetId" not in game.get("/game/session", bot["token"])["privateRole"] for bot in bots.values()), 'Unexpected private/session response')
        elif number == 40:
            require(own()["role"] == "DOCTOR", "Unexpected scenario result")
            require(own()["lifecycleNotice"]["transformed"], "Unexpected scenario result")
            require("mimicTargetId" not in own(), "Unexpected scenario result")
        elif number == 41:
            require(own()["role"] == "MAFIOSO", "Unexpected scenario result")
            vote_after_morning(game_id, 1, bots["Sheriff"]["id"])
            game.phase("GAME_OVER")
            require(game.get("/game/result")["winner"] == "MAFIA", "Unexpected scenario result")
            wait_for(lambda: game.get("")["status"] == "FINISHED", "room ready for rematch")
            game.post("/game/reset", {"gameId": game_id})
            require(bots == game.bots(), 'Unexpected private/session response')
            require(game.start() != game_id, "Unexpected scenario result")
            require(own()["role"] == "MIMIC" and "mimicTargetId" not in own() and "lifecycleNotice" not in own(), "Unexpected scenario result")
        elif number == 42:
            require(own()["role"] == "MIMIC", "Unexpected scenario result")
            vote_after_morning(game_id, 1)
            game.phase("VOTE_RESULTS")
            require(own()["role"] == "DOCTOR", "Unexpected scenario result")
            require(own()["lifecycleNotice"]["phase"] == "VOTE_RESULTS", "Unexpected scenario result")
        elif number == 44:
            require(own()["role"] == "SILENCER", "Unexpected scenario result")
            require(own()["partnerId"] == bots["Partner"]["id"], "Unexpected scenario result")
        elif number == 47:
            require(not first["eliminatedPlayers"], "Unexpected scenario result")
            next_night(game_id, 1)
            require([player["nickname"] for player in wake(2)["eliminatedPlayers"]] == ["Target"], "Unexpected scenario result")
            next_night(game_id, 2)
            game.action("REVIVE", "Target")
            verify_revival(["Target"], 3)
            restored = game.get("/game/session", bots["Target"]["token"])["privateRole"]
            require(restored["role"] == "SERIAL_KILLER" and restored["shieldAvailable"] is False, "Unexpected scenario result")
        else:
            name = "Mafia A" if number in (35, 45) else "Target"
            if number == 46:
                name = "Civil"
            require(name in {player["nickname"] for player in first["eliminatedPlayers"]}, "Unexpected scenario result")
            if number == 43:
                require(own()["role"] == "PRIEST" and own()["revivalAvailable"], "Unexpected scenario result")
            next_night(game_id, 1)
            if number == 46:
                verify_revival(["Civil"], 2)
                require(own()["role"] == "PRIEST" and not own()["revivalAvailable"], "Unexpected scenario result")
            else:
                game.action("REVIVE", name)
                if number == 36:
                    verify_revival([], 2)
                    require(own()["revivalAvailable"], "Unexpected scenario result")
                    next_night(game_id, 2)
                    game.action("REVIVE", name)
                round_number = 3 if number == 36 else 2
                result = verify_revival([name], round_number)
                require(not own()["revivalAvailable"], "Unexpected scenario result")
                restored = game.get("/game/session", bots[name]["token"])
                require(next(player for player in restored["room"]["players"] if player["id"] == bots[name]["id"])["alive"], "Unexpected scenario result")
                if number in (38, 43):
                    require(restored["privateRole"]["role"] == "CIVILIAN", "Unexpected scenario result")
                if number == 37:
                    require(any(player["nickname"] == "Tester" for player in result["eliminatedPlayers"]), "Unexpected scenario result")
                if number == 45:
                    require(any(player["nickname"] == "Mafia B" for player in result["eliminatedPlayers"]), "Unexpected scenario result")
                    game.post("/game/day/confirm", {"gameId": game_id, "round": 2})
                    game.phase("VOTING")
    game.verify_no_session_leak()
    return game.path.stem


def check_runoff_scenario(game, number):
    # Use the simulator for isolated roster preparation, then drive every
    # ballot directly so bot timing and automatic preferences cannot alter it.
    with game.simulator():
        bots = game.bots()
    game.post("/game/start")
    game_id = game.get("/game/session")["game"]["gameId"]
    for token in [game.host, *(bot["token"] for bot in bots.values())]:
        api.request(game.room + "/game/ready", method="POST", token=token, data={"gameId": game_id})
    game.phase("NIGHT")
    game.action("JAIL", "Cleaner")

    def state(actor):
        return game.get("/game/night", bots[actor]["token"])

    def vote(actor, target, voting_round, expected=(200,)):
        return api.request(game.room + "/game/night/action", method="POST", token=bots[actor]["token"],
                           data={"gameId": game_id, "round": 1, "mafiaVotingRound": voting_round,
                                 "actionType": "MAFIA_KILL", "targetId": bots[target]["id"]},
                           expected=expected)[1]

    vote("Mafia A", "Civil A", 1)
    vote("Mafia B", "Civil B", 1)
    vote("Cleaner", "Civil C", 1)
    investigation = {"gameId": game_id, "round": 1, "mafiaVotingRound": 1,
                     "actionType": "INVESTIGATE", "targetId": bots["Mafia A"]["id"]}
    api.request(game.room + "/game/night/action", method="POST",
                token=bots["Detective"]["token"], data=investigation)
    last_round = 2 if number in (48, 51) else 3
    for voting_round in range(2, last_round + 1):
        wait_for(lambda: state("Mafia A")["mafiaVotingRound"] == voting_round, f"runoff {voting_round}")
        ballot = next(action for action in state("Cleaner")["actions"] if action["actionType"] == "MAFIA_KILL")
        require({entry["nickname"] for entry in ballot["availableTargets"]} == {"Civil A", "Civil B"},
                "Blocked vote must not set candidates or hide them from its owner")
        vote("Cleaner", "Civil A", voting_round)
        updated = vote("Cleaner", "Civil B", voting_round)
        restored = state("Cleaner")
        accepted = next(action for action in restored["actions"] if action["actionType"] == "MAFIA_KILL")
        require(restored["canAct"] and accepted["selectedTargetId"] == bots["Civil B"]["id"] and
                updated["mafiaVotes"] == restored["mafiaVotes"] and
                state("Mafia A")["mafiaVotes"][bots["Cleaner"]["id"]] == bots["Civil B"]["id"],
                "Submitted ballot must be changeable, restorable and visible without a blockade marker")
        require(not {"blockedActors", "jailedPlayer", "nightAbilityBlocked"} & restored.keys(),
                "Night response exposed a blockade")
        locked = state("Detective")["actions"][0]
        require(locked["locked"] is True and locked["selectedTargetId"] == bots["Mafia A"]["id"],
                "Investigation must remain locked throughout runoff")
        vote("Cleaner", "Civil A", voting_round - 1, expected=(409,))
        if number != 51:
            vote("Mafia A", "Civil A", voting_round)
            second = "Civil A" if number == 49 and voting_round == 3 else "Civil B"
            if number != 48:
                vote("Mafia B", second, voting_round)

    game.phase("DAY_RESULTS")
    result = game.get("/game/night/result")
    expected = ["Civil A"] if number in (48, 49) else []
    require([entry["nickname"] for entry in result["eliminatedPlayers"]] == expected,
            "Runoff outcome differed from counted ballots")
    require(game.get("/game/night/investigation", bots["Detective"]["token"])["mafia"],
            "The locked investigation did not resolve")
    require(game.get("/game/day", bots["Cleaner"]["token"])["nightAbilityBlocked"] is True,
            "Missing private morning notice")
    require("nightAbilityBlocked" not in game.get("/game/day", bots["Mafia A"]["token"]),
            "Another session saw the private notice")
    game.verify_no_session_leak()
    return game.path.stem


def check_custom_scenario(game):
    preset = game.plan["customSettings"]
    expected = scenario_room_settings(game.plan)

    def check_settings():
        saved = game.get("")["settings"]
        require(all(saved[key] == value for key, value in expected.items()), "Simulator changed the saved CUSTOM rules")

    def day_action(action, **data):
        phase = game.get("/game/day")
        return game.post(f"/game/day/{action}", {"gameId": phase["gameId"], "round": phase["round"], **data})

    def window(state, seconds):
        require(seconds - 3 <= seconds_left(state) <= seconds, "Server deadline differs from the CUSTOM scenario")

    with game.simulator():
        check_settings()
        game_id = game.start()
        check_settings()
        window(game.get("/game/night"), preset["nightSeconds"])

        if game.path.stem == "custom-two-runoffs":
            for voting_round in (1, 2, 3):
                def night_round():
                    state = game.get("/game/night")
                    return state if state["mafiaVotingRound"] == voting_round else None
                state = wait_for(night_round, "CUSTOM runoff")
                if voting_round > 1:
                    window(state, 30)
                    ballot = next(action for action in state["actions"] if action["actionType"] == "MAFIA_KILL")
                    require({target["nickname"] for target in ballot["availableTargets"]} == {"Civil A", "Civil B"},
                            "Unexpected runoff candidates")
                game.action("MAFIA_KILL", "Civil A")
            game.phase("DAY_RESULTS")
            require(not game.get("/game/night/result")["eliminatedPlayers"], "Third tie should prevent an attack")
        else:
            detective = game.path.stem == "custom-detective-short"
            if detective:
                game.action("INVESTIGATE", "Mafia A")
            else:
                game.action("MAFIA_KILL", "Civil A")
            game.phase("DAY_RESULTS")
            victim, = game.get("/game/night/result")["eliminatedPlayers"]
            require(victim["nickname"] == "Civil A", "Unexpected night result")
            require((victim.get("role") == "CIVILIAN") if preset["revealRoleOnElimination"]
                    else "role" not in victim, "Night result ignored the reveal flag")
            if detective:
                require(game.get("/game/night/investigation")["mafia"], "Missing private investigation")
            day_action("confirm")

            if game.path.stem == "custom-rematch":
                game.phase("VOTING")
                day_action("vote", skip=True, targetId=None)
                game.phase("GAME_OVER")
                wait_for(lambda: game.get("")["status"] == "FINISHED", "finished room")
                game.post("/game/reset", {"gameId": game_id})
                check_settings()
                require(game.get("")["status"] == "WAITING", "Rematch did not reopen lobby")
                expected = {**expected, "discussionTime": 120,
                            "customRules": {**expected["customRules"], "nightSeconds": 45}}
                api.request(game.room + "/game/settings", method="PUT", token=game.host,
                            data={**expected, "maxPlayers": 6})
                check_settings()
                require(game.start() != game_id, "Rematch reused the game ID")
                window(game.get("/game/night"), 45)
            else:
                game.phase("DISCUSSION")
                discussion = game.get("/game/day")
                window(discussion, preset["discussionTime"])
                require(discussion["canVoteToSkipDiscussion"] == preset["allowDiscussionSkip"],
                        "Discussion skip flag differed from saved rules")
                if detective:
                    game.post("/game/day/discussion-skip", {"gameId": game_id, "round": 1, "skip": True}, expected=(403,))
                else:
                    day_action("discussion-skip", skip=True)
                    require(game.get("/game/day")["votedToSkipDiscussion"], "Discussion vote was not saved")
                if detective:
                    game.phase("VOTING")
                else:
                    wait_for(lambda: game.get("/game/day")["phase"] == "VOTING", "long CUSTOM discussion", seconds=130)
                voting = game.get("/game/day")
                window(voting, preset["votingSeconds"])
                require(instant(voting["serverTime"]) >= instant(discussion["deadline"]), "Discussion ended before its deadline")
                if detective:
                    game.post("/game/day/vote", {"gameId": game_id, "round": 1, "skip": True}, expected=(403,))
                    day_action("vote", skip=False, targetId=game.bots()["Mafia A"]["id"])
                    game.phase("VOTE_RESULTS")
                    eliminated = game.get("/game/day/vote-result")["eliminatedPlayer"]
                    require(eliminated and eliminated["role"] == "MAFIOSO", "Missing revealed day role")
                else:
                    day_action("vote", skip=True, targetId=None)
                    game.phase("VOTE_RESULTS")
                    require(game.get("/game/day/vote-result")["skipVotes"] >= 1, "Elimination skip was not counted")
        check_settings()
    game.verify_no_session_leak()
    return game.path.stem



def check_scenario(path, state_dir):
    number = int(path.name[:2])
    game = Game(path, state_dir)
    if number >= 48:
        return check_runoff_scenario(game, number)
    if number >= 34:
        return check_resurrection_scenario(game, number)
    if number >= 29:
        return check_executioner_scenario(game, number)
    if number >= 19:
        return check_attack_scenario(game, number)
    if number >= 9:
        return check_blocking_scenario(game, number)
    with game.simulator():
        first_id = game.start()
        expected = {
            1: ("INVESTIGATE", ("Partner",)),
            2: ("INVESTIGATE", ("Civil",)),
            3: ("INFORM", ("Doctor",)),
            4: ("COMPARE_TEAMS", ("Civil", "Doctor")),
            5: ("COMPARE_TEAMS", ("Mafia", "Civil")),
            6: ("COMPARE_TEAMS", ("Partner", "Civil")),
            7: ("CLEAN", ("Informant",)),
            8: ("FRAME", ("Doctor",)),
        }
        action, names = expected[number]
        game.action(action, *names)
        if number == 8:
            before = game.bots()
            journalist = before["Journalist"]["token"]
            expected_pair = [before[name]["id"] for name in ("Informant", "Detective")]
            saved_pair = wait_for(lambda: game.get("/game/night", journalist)["actions"][0]["selectedTargetIds"],
                                  "journalist's pair before restart")
            verify_saved_pair(saved_pair, expected_pair)

        if number != 8:
            morning = game.phase("DAY_RESULTS")
            if number in (1, 2):
                require(game.get("/game/night/investigation")["mafia"] is (number == 2), "Unexpected scenario result")
            elif number == 3:
                verify_informant_report(game.get("/game/night/informant-reports")["reports"],
                                            game.bots()["Doctor"]["id"], "Doctor", "DOCTOR")
                civilian = game.bots()["Civil"]["token"]
                api.request(game.room + "/game/night/informant-reports", token=civilian, expected=(403,))
            elif number in (4, 5, 6):
                reports = game.get("/game/night/journalist-reports")["reports"]
                require(reports[0]["sameTeam"] is (number == 4), "Unexpected scenario result")
                require([reports[0]["first"]["nickname"], reports[0]["second"]["nickname"]] == list(names), "Unexpected scenario result")
            elif number == 7:
                bots = game.bots()
                require(not game.get("/game/night/investigation", bots["Detective"]["token"])["mafia"], 'Unexpected private/session response')
                verify_informant_report(game.get("/game/night/informant-reports", bots["Informant"]["token"])["reports"],
                                       bots["Doctor"]["id"], "Doctor", "DOCTOR")
                require(not game.get("/game/night/journalist-reports", bots["Journalist"]["token"])["reports"][0]["sameTeam"], 'Unexpected private/session response')
            if number in (1, 3):
                game.post("/game/day/confirm", {"gameId": first_id, "round": morning["round"]})
                game.phase("VOTING")
                if number == 3:
                    verify_informant_report(game.get("/game/night/informant-reports")["reports"],
                                            game.bots()["Doctor"]["id"], "Doctor", "DOCTOR")

    if number == 8:
        with game.simulator() as restarted:
            require(restarted.poll() is None, "Unexpected scenario result")
            require(game.bots() == before, 'Unexpected private/session response')
            journalist = before["Journalist"]["token"]
            verify_saved_pair(game.get("/game/night", journalist)["actions"][0]["selectedTargetIds"], expected_pair)
            morning = game.phase("DAY_RESULTS")
            informant = before["Informant"]["token"]
            require(not game.get("/game/night/journalist-reports", journalist)["reports"][0]["sameTeam"], "Unexpected scenario result")
            require(game.get("/game/night/investigation", before["Detective"]["token"])["mafia"], 'Unexpected private/session response')
            verify_informant_report(game.get("/game/night/informant-reports", informant)["reports"],
                                    before["Doctor"]["id"], "Doctor", "DOCTOR")
            game.post("/game/day/confirm", {"gameId": first_id, "round": morning["round"]})
            game.phase("GAME_OVER")
            wait_for(lambda: game.get("")["status"] == "FINISHED", "finished room before rematch")
            game.post("/game/reset", {"gameId": first_id})
            require(game.bots() == before, 'Unexpected private/session response')
            require(len(game.get("")["players"]) == len(before) + 1, "Unexpected scenario result")
            second_id = game.start()
            require(second_id != first_id, "Unexpected scenario result")
            require(game.get("/game/night/journalist-reports", journalist) == {"gameId": second_id, "reports": []}, "Unexpected scenario result")
            require(game.get("/game/night/informant-reports", informant) == {"gameId": second_id, "reports": []}, "Unexpected scenario result")
    game.verify_no_session_leak()
    return path.stem


def check_local_gate():
    _, created = api.request("", method="POST", data={
        "nickname": "Gate Host", "maxPlayers": 4, "discussionTime": 60, "gameMode": "CLASSIC",
    })
    room = f"/{created['room']['code']}"
    for index in range(3):
        api.request(room + "/join", method="POST", data={"nickname": f"Gate Bot {index}"})
    api.request(room + "/game/start", method="POST", token=created["sessionToken"], expected=(409,))
    api.request(room + "/game/debug/roles", expected=(404,))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--custom", action="store_true", help="Verify the four manual CUSTOM presets.")
    options = parser.parse_args()
    api.BASE_URL = BASE_URL
    check_local_gate()
    with tempfile.TemporaryDirectory(prefix="mafija-role-testing-check-") as directory:
        state_dir = Path(directory)
        # Construct the private session directory before launching simultaneous processes.
        state_dir.chmod(0o700)
        paths = sorted(CUSTOM_SCENARIOS.glob("custom-*.json") if options.custom else SCENARIOS.glob("*.json"))
        with ThreadPoolExecutor(max_workers=min(16, len(paths))) as executor:
            futures = [executor.submit(check_custom_scenario, Game(path, state_dir)) if options.custom
                       else executor.submit(check_scenario, path, state_dir) for path in paths]
            for path, future in zip(paths, futures):
                try:
                    print(f"PASS {future.result()}", flush=True)
                except (AssertionError, KeyError, RuntimeError, OSError) as error:
                    detail = str(error) if isinstance(error, (api.ApiError, AssertionError)) else type(error).__name__
                    print(f"FAIL {path.stem}: {detail or type(error).__name__}", flush=True)
                    return 1
    print(f"SUMMARY {len(paths)}/{len(paths)} development scenarios passed.", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
