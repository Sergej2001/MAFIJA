"""Exercise all development fixtures against a running role-testing backend on 8082."""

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
from simulate_role_testing import BASE_URL, DEFAULT_ROOT, validate_plan
from simulator_sessions import SessionStore


SCRIPTS = Path(__file__).resolve().parent
SCENARIOS = SCRIPTS / "role_testing_scenarios"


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
            "discussionTime": 60, "gameMode": "EXTENDED",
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
        assert snapshot["privateRole"]["role"] == self.plan["human"]["role"]
        game_id = snapshot["game"]["gameId"]
        self.post("/game/ready", {"gameId": game_id})
        self.phase("NIGHT")
        return game_id

    def verify_no_session_leak(self):
        logs = self.log.read_text(encoding="utf-8")
        assert self.host not in logs
        assert all(bot["token"] not in logs for bot in self.bots().values())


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
            assert {target["nickname"] for target in attack["availableTargets"]} == {"Civil A", "Civil B"}
            jail = game.get("/game/night")["actions"][0]
            assert jail["locked"] is True
            assert jail["selectedTargetId"] == bots["Cleaner"]["id"]
            game.post("/game/night/action", {
                "gameId": runoff["gameId"], "round": runoff["round"], "mafiaVotingRound": 2,
                "actionType": "JAIL", "targetId": bots["Mafia A"]["id"],
            }, expected=(409,))
            assert not game.get("/game/night", bots["Cleaner"]["token"])["canAct"]
            assert "nightAbilityBlocked" not in game.get("/game/day", bots["Cleaner"]["token"])

        game.phase("DAY_RESULTS")
        result = game.get("/game/night/result")
        eliminated = [player["nickname"] for player in result["eliminatedPlayers"]]
        if number == 17:
            assert len(eliminated) == 1 and eliminated[0] in {"Civil A", "Civil B"}
        else:
            assert eliminated == ([victim] if victim else [])
        for field in ("jailor", "hypnotist", "blockedActors", "jailedPlayer", "nightAbilityBlocked"):
            assert field not in result

        notified = {target, "Doctor"} if number == 14 else {target}
        for name, bot in bots.items():
            own_day = game.get("/game/day", bot["token"])
            if name in notified:
                assert own_day["nightAbilityBlocked"] is True
            else:
                assert "nightAbilityBlocked" not in own_day
        assert "nightAbilityBlocked" not in game.get("/game/day")

        if number in (9, 14):
            api.request(game.room + "/game/night/investigation", token=bots["Detective"]["token"], expected=(404,))
        elif number in (11, 13, 16):
            assert game.get("/game/night/investigation", bots["Detective"]["token"])["mafia"]
        elif number == 18:
            assert game.get("/game/night/journalist-reports", bots["Journalist"]["token"])["reports"] == []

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
        assert set(names) == expected and len(names) == len(expected), "Unexpected morning eliminations"
        assert set(result) == {"gameId", "round", "eliminatedPlayers", "silencedPlayer"}, "Private attack data exposed"

    with game.simulator():
        game_id = game.start()
        if attacked:
            action = "SHERIFF_ATTACK" if number <= 21 else "SERIAL_ATTACK"
            if number == 19:
                game.action(action, attacked)
                game.post("/game/night/action", {
                    "gameId": game_id, "round": 1, "mafiaVotingRound": 1, "actionType": action, "targetId": None,
                })
                assert game.get("/game/night")["actions"][0]["selectedTargetId"] is None
            game.action(action, attacked)

        verify_morning(eliminated)
        reconnected = game.get("/game/session")
        if shield is not None:
            assert reconnected["privateRole"]["shieldAvailable"] is shield
            other = next(iter(game.bots().values()))
            assert "shieldAvailable" not in game.get("/game/session", other["token"])["privateRole"]
            for _ in range(2):
                own_day = game.get("/game/day")
                if shield is False:
                    assert own_day["shieldSpentTonight"] is True
                else:
                    assert "shieldSpentTonight" not in own_day
            assert "shieldSpentTonight" not in game.get("/game/day", other["token"])
        if number == 21:
            assert game.get("/game/day")["nightAbilityBlocked"] is True
        if number in (27, 28):
            game.post("/game/day/confirm", {"gameId": game_id, "round": 1})
            game.phase("VOTING")
            game.post("/game/day/vote", {"gameId": game_id, "round": 1, "targetId": None, "skip": True})
            assert game.phase("NIGHT")["round"] == 2
            game.action("SERIAL_ATTACK", "Mafia" if number == 27 else "Sheriff")
            verify_morning({"Mafia", "Tester"} if number == 27 else {"Sheriff"}, round_number=2)
            assert "shieldSpentTonight" not in game.get("/game/day")
            game.phase("GAME_OVER")
            result = game.get("/game/result")
            assert result["winner"] == ("DRAW" if number == 27 else "SERIAL_KILLER")
    game.verify_no_session_leak()
    return game.path.stem


def check_executioner_scenario(game, number):
    def secret_snapshot(target_id, role="EXECUTIONER"):
        own = game.get("/game/session")["privateRole"]
        assert own["role"] == role
        assert own.get("executionerTargetId") == target_id

    def vote_skip(game_id):
        game.phase("VOTING")
        game.post("/game/day/vote", {"gameId": game_id, "round": 1, "targetId": None, "skip": True})

    with game.simulator():
        first_id = game.start()
        bots = game.bots()
        target_id = bots["Target"]["id"]
        secret_snapshot(target_id)
        assert not game.get("/game/night")["actions"]
        for player in bots.values():
            assert "executionerTargetId" not in game.get("/game/session", player["token"])["privateRole"]

        def first_result():
            status, result = api.request(game.room + "/game/night/result", token=game.host, expected=(200, 409))
            return result if status == 200 and result["round"] == 1 else None

        result = wait_for(first_result, "first executioner night result")
        assert "executionerTargetId" not in result
        deaths = {player["nickname"] for player in result["eliminatedPlayers"]}
        if number in (30, 33):
            assert deaths == {"Target"}
            game.phase("DAY_RESULTS")
            secret_snapshot(None, "JESTER")
            secret_snapshot(None, "JESTER")
            assert game.get("/game/day")["executionerBecameJester"] is True
            assert "executionerBecameJester" not in game.get("/game/day", bots["Mafia"]["token"])
            game.post("/game/day/confirm", {"gameId": first_id, "round": 1})
            vote_skip(first_id)
            expected_winner = "JESTER"
        elif number == 29:
            assert not deaths
            game.phase("DAY_RESULTS")
            secret_snapshot(target_id)
            game.post("/game/day/confirm", {"gameId": first_id, "round": 1})
            vote_skip(first_id)
            expected_winner = "EXECUTIONER"
        else:
            assert deaths == ({"Tester"} if number == 31 else {"Tester", "Target"})
            secret_snapshot(None)
            assert "executionerBecameJester" not in game.get("/game/day")
            expected_winner = "MAFIA"

        game.phase("GAME_OVER")
        result = game.get("/game/result")
        assert result["winner"] == expected_winner
        rows = {row["nickname"]: row for row in result["playerRoles"]}
        assert set(rows) == {"Tester", *bots}
        assert rows["Tester"]["initialRole"] == "EXECUTIONER"
        assert rows["Tester"]["finalRole"] == ("JESTER" if number in (30, 33) else "EXECUTIONER")
        assert all(set(row) == {"id", "nickname", "initialRole", "finalRole"} for row in rows.values())
        assert "executionerTargetId" not in result and "executionerBecameJester" not in result
        if number in (29, 30, 33):
            assert [player["nickname"] for player in result["winners"]] == ["Tester"]

        if number == 33:
            wait_for(lambda: game.get("")["status"] == "FINISHED", "room ready for rematch")
            game.post("/game/reset", {"gameId": first_id})
            assert game.bots() == bots
            assert game.start() != first_id
            secret_snapshot(target_id)
            assert "executionerBecameJester" not in game.get("/game/day")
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
        assert game.phase("NIGHT")["round"] == round_number + 1

    def verify_revival(expected, round_number):
        result = wake(round_number)
        assert [player["nickname"] for player in result.get("revivedPlayers", [])] == expected
        assert "priestId" not in result
        return result

    with game.simulator():
        game_id = game.start()
        bots = game.bots()
        if number in (40, 41, 42, 43, 44, 46):
            game.action("MIMIC_TARGET", "Target")
        first = wake(1)

        if number == 39:
            assert own()["mimicTargetId"] in {bot["id"] for bot in bots.values()}
            assert all("mimicTargetId" not in game.get("/game/session", bot["token"])["privateRole"] for bot in bots.values())
        elif number == 40:
            assert own()["role"] == "DOCTOR"
            assert own()["lifecycleNotice"]["transformed"]
            assert "mimicTargetId" not in own()
        elif number == 41:
            assert own()["role"] == "MAFIOSO"
            vote_after_morning(game_id, 1, bots["Sheriff"]["id"])
            game.phase("GAME_OVER")
            assert game.get("/game/result")["winner"] == "MAFIA"
            wait_for(lambda: game.get("")["status"] == "FINISHED", "room ready for rematch")
            game.post("/game/reset", {"gameId": game_id})
            assert bots == game.bots()
            assert game.start() != game_id
            assert own()["role"] == "MIMIC" and "mimicTargetId" not in own() and "lifecycleNotice" not in own()
        elif number == 42:
            assert own()["role"] == "MIMIC"
            vote_after_morning(game_id, 1)
            game.phase("VOTE_RESULTS")
            assert own()["role"] == "DOCTOR"
            assert own()["lifecycleNotice"]["phase"] == "VOTE_RESULTS"
        elif number == 44:
            assert own()["role"] == "SILENCER"
            assert own()["partnerId"] == bots["Partner"]["id"]
        elif number == 47:
            assert not first["eliminatedPlayers"]
            next_night(game_id, 1)
            assert [player["nickname"] for player in wake(2)["eliminatedPlayers"]] == ["Target"]
            next_night(game_id, 2)
            game.action("REVIVE", "Target")
            verify_revival(["Target"], 3)
            restored = game.get("/game/session", bots["Target"]["token"])["privateRole"]
            assert restored["role"] == "SERIAL_KILLER" and restored["shieldAvailable"] is False
        else:
            name = "Mafia A" if number in (35, 45) else "Target"
            if number == 46:
                name = "Civil"
            assert name in {player["nickname"] for player in first["eliminatedPlayers"]}
            if number == 43:
                assert own()["role"] == "PRIEST" and own()["revivalAvailable"]
            next_night(game_id, 1)
            if number == 46:
                verify_revival(["Civil"], 2)
                assert own()["role"] == "PRIEST" and not own()["revivalAvailable"]
            else:
                game.action("REVIVE", name)
                if number == 36:
                    verify_revival([], 2)
                    assert own()["revivalAvailable"]
                    next_night(game_id, 2)
                    game.action("REVIVE", name)
                round_number = 3 if number == 36 else 2
                result = verify_revival([name], round_number)
                assert not own()["revivalAvailable"]
                restored = game.get("/game/session", bots[name]["token"])
                assert next(player for player in restored["room"]["players"] if player["id"] == bots[name]["id"])["alive"]
                if number in (38, 43):
                    assert restored["privateRole"]["role"] == "CIVILIAN"
                if number == 37:
                    assert any(player["nickname"] == "Tester" for player in result["eliminatedPlayers"])
                if number == 45:
                    assert any(player["nickname"] == "Mafia B" for player in result["eliminatedPlayers"])
                    game.post("/game/day/confirm", {"gameId": game_id, "round": 2})
                    game.phase("VOTING")
    game.verify_no_session_leak()
    return game.path.stem


def check_scenario(path, state_dir):
    number = int(path.name[:2])
    game = Game(path, state_dir)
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
            wait_for(lambda: game.get("/game/night", journalist)["actions"][0]["selectedTargetIds"],
                     "journalist's pair before restart")

        if number != 8:
            morning = game.phase("DAY_RESULTS")
            if number in (1, 2):
                assert game.get("/game/night/investigation")["mafia"] is (number == 2)
            elif number == 3:
                assert game.get("/game/night/informant-reports")["reports"][0]["role"] == "DOCTOR"
                civilian = game.bots()["Civil"]["token"]
                api.request(game.room + "/game/night/informant-reports", token=civilian, expected=(403,))
            elif number in (4, 5, 6):
                reports = game.get("/game/night/journalist-reports")["reports"]
                assert reports[0]["sameTeam"] is (number == 4)
                assert [reports[0]["first"]["nickname"], reports[0]["second"]["nickname"]] == list(names)
            elif number == 7:
                bots = game.bots()
                assert not game.get("/game/night/investigation", bots["Detective"]["token"])["mafia"]
                assert game.get("/game/night/informant-reports", bots["Informant"]["token"])["reports"]
                assert not game.get("/game/night/journalist-reports", bots["Journalist"]["token"])["reports"][0]["sameTeam"]
            if number in (1, 3):
                game.post("/game/day/confirm", {"gameId": first_id, "round": morning["round"]})
                game.phase("VOTING")
                if number == 3:
                    assert game.get("/game/night/informant-reports")["reports"][0]["role"] == "DOCTOR"

    if number == 8:
        with game.simulator() as restarted:
            assert restarted.poll() is None
            assert game.bots() == before
            morning = game.phase("DAY_RESULTS")
            journalist = before["Journalist"]["token"]
            informant = before["Informant"]["token"]
            assert not game.get("/game/night/journalist-reports", journalist)["reports"][0]["sameTeam"]
            assert game.get("/game/night/investigation", before["Detective"]["token"])["mafia"]
            assert game.get("/game/night/informant-reports", informant)["reports"][0]["role"] == "DOCTOR"
            game.post("/game/day/confirm", {"gameId": first_id, "round": morning["round"]})
            game.phase("GAME_OVER")
            wait_for(lambda: game.get("")["status"] == "FINISHED", "finished room before rematch")
            game.post("/game/reset", {"gameId": first_id})
            assert game.bots() == before
            assert len(game.get("")["players"]) == len(before) + 1
            second_id = game.start()
            assert second_id != first_id
            assert game.get("/game/night/journalist-reports", journalist) == {"gameId": second_id, "reports": []}
            assert game.get("/game/night/informant-reports", informant) == {"gameId": second_id, "reports": []}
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
    api.BASE_URL = BASE_URL
    check_local_gate()
    with tempfile.TemporaryDirectory(prefix="mafija-role-testing-check-") as directory:
        state_dir = Path(directory)
        # Construct the private session directory before launching simultaneous processes.
        state_dir.chmod(0o700)
        paths = sorted(SCENARIOS.glob("*.json"))
        with ThreadPoolExecutor(max_workers=len(paths)) as executor:
            futures = [executor.submit(check_scenario, path, state_dir) for path in paths]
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
