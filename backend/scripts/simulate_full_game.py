"""Drive the public MAFIJA HTTP API without a phone or third-party dependencies."""

import argparse
from collections import Counter
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass, field, replace
from datetime import datetime
import json
import math
import random
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


MAFIA_ROLES = {"MAFIOSO", "SILENCER", "CLEANER", "FRAMER", "INFORMANT", "HYPNOTIST"}
NEUTRAL_ROLES = {"JESTER", "SERIAL_KILLER", "EXECUTIONER", "MIMIC"}
BASIC_ROLES = {"MAFIOSO", "CIVILIAN"}
ROLE_ACTIONS = {
    "MAFIOSO": {"MAFIA_KILL"},
    "SILENCER": {"MAFIA_KILL", "SILENCE"},
    "CLEANER": {"MAFIA_KILL", "CLEAN"},
    "FRAMER": {"MAFIA_KILL", "FRAME"},
    "INFORMANT": {"MAFIA_KILL", "INFORM"},
    "HYPNOTIST": {"MAFIA_KILL", "HYPNOTIZE"},
    "DOCTOR": {"HEAL"},
    "DETECTIVE": {"INVESTIGATE"},
    "BODYGUARD": {"PROTECT"},
    "CIVILIAN": {"SUSPICION"},
    "MAYOR": {"SUSPICION"},
    "JESTER": {"SUSPICION"},
    "JOURNALIST": {"COMPARE_TEAMS"},
    "JAILOR": {"JAIL"},
    "SHERIFF": {"SHERIFF_ATTACK"},
    "PRIEST": {"REVIVE"},
    "SERIAL_KILLER": {"SERIAL_ATTACK"},
    "EXECUTIONER": set(),
    "MIMIC": {"MIMIC_TARGET"},
}


@dataclass(frozen=True)
class Player:
    id: str
    nickname: str
    token: str = field(repr=False)


@dataclass(frozen=True)
class Scenario:
    players: int
    mode: str
    games: int = 1
    role_timeout: bool = False
    morning_timeout: bool = False
    runoff: bool = False
    silence: str = "self"
    defense: str = ""
    natural_discussion: bool = False
    mafia_win: bool = False


SUITE = (
    Scenario(4, "CLASSIC", games=2, natural_discussion=True, mafia_win=True),
    Scenario(6, "CLASSIC", games=2, role_timeout=True, morning_timeout=True, defense="heal"),
    Scenario(7, "CLASSIC", games=2, runoff=True),
    Scenario(8, "EXTENDED", games=2, defense="protect"),
    Scenario(10, "EXTENDED", silence="partner"),
    Scenario(11, "EXTENDED", silence="other"),
    Scenario(15, "CLASSIC"),
    Scenario(20, "EXTENDED"),
)


def require(condition, message):
    if not condition:
        raise AssertionError(message)


def check_public_room(room, custom_rules=None):
    require(set(room) == {"id", "code", "status", "gameId", "settings", "players"},
            "public room contains unexpected fields")
    settings_fields = {"maxPlayers", "discussionTime", "gameMode"}
    if custom_rules is not None:
        settings_fields.add("customRules")
        require(room["settings"]["customRules"] == custom_rules, "public custom settings changed")
    require(set(room["settings"]) == settings_fields, "room settings contain unexpected fields")
    require(all(set(player) == {"id", "nickname", "host", "alive"} for player in room["players"]),
            "public roster exposed private data")


def instant(value):
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def seconds_left(state, field="deadline"):
    return (instant(state[field]) - instant(state["serverTime"])).total_seconds()


class Simulation:
    def __init__(self, url, scenario, seed, timeout):
        self.url = url.rstrip("/")
        self.scenario = scenario
        self.seed = seed
        self.rng = random.Random(seed)
        self.timeout = timeout
        self.deadline = time.monotonic() + timeout
        self.label = f"{scenario.players}/{scenario.mode}"
        self.code = None
        self.game_id = None
        self.round = 0
        self.players = []
        self.roles = {}
        self.former_silencer = None
        self.coverage = set()
        self.completed = []

    def log(self, message):
        print(f"[{self.label} seed={self.seed}] {message}", flush=True)

    def remaining(self):
        remaining = self.deadline - time.monotonic()
        require(remaining > 0, f"game timeout at round {self.round} ({self.timeout}s)")
        return remaining

    def request(self, path, player=None, data=None, expected=200, *, method=None):
        headers = {"Accept": "application/json"}
        if player:
            headers["X-Session-Token"] = player.token
        if data is not None:
            headers["Content-Type"] = "application/json"
        request = Request(
            self.url + path,
            data=None if data is None else json.dumps(data).encode(),
            headers=headers,
            method=method,
        )
        try:
            with urlopen(request, timeout=min(5, self.remaining())) as response:
                status = response.status
                body = response.read()
        except HTTPError as error:
            status = error.code
            error.close()
            body = None
        except (URLError, TimeoutError) as error:
            raise AssertionError(f"{request.get_method()} {path}: {type(error).__name__}") from None
        require(status == expected, f"{request.get_method()} {path}: HTTP {status}, expected {expected}")
        return json.loads(body) if body else None

    def game_call(self, path="", player=None, data=None, expected=200):
        return self.request(
            f"/rooms/{self.code}/game{path}", player or self.players[0], data, expected
        )

    def action(self, path, player, expected=200, **data):
        return self.game_call(
            path, player, {"gameId": self.game_id, "round": self.round, **data}, expected
        )

    def snapshot(self, player):
        snapshot = self.game_call("/session", player)
        require(snapshot["playerId"] == player.id, "session identity changed")
        require("sessionToken" not in snapshot, "session endpoint exposed a token")
        public = snapshot["room"]
        check_public_room(public)
        require(public["gameId"] == (snapshot["game"] or {}).get("gameId"),
                "room and game IDs differ in session response")
        entry = next(entry for entry in public["players"] if entry["id"] == player.id)
        require(entry["nickname"] == player.nickname, "nickname changed on reconnect")
        return snapshot

    def wait(self, phases, *, observer=None, round_number=None):
        while True:
            state = self.game_call(player=observer)
            require(state["gameId"] == self.game_id, "unexpected game ID")
            if state["phase"] in phases and (round_number is None or state["round"] == round_number):
                return state
            require(state["phase"] != "GAME_OVER", f"unexpected game over while waiting for {phases}")
            time.sleep(min(0.25, self.remaining()))

    def create_room(self, custom_rules=None, discussion_time=60):
        def accept(reply, nickname):
            self.players.append(Player(reply["playerId"], nickname, reply["sessionToken"]))

        nickname = "Bot01"
        created = self.request("/rooms", data={
            "nickname": nickname,
            "maxPlayers": self.scenario.players,
            "discussionTime": discussion_time,
            "gameMode": self.scenario.mode,
            **({"customRules": custom_rules} if custom_rules is not None else {}),
        }, expected=201)
        self.code = created["room"]["code"]
        accept(created, nickname)
        for number in range(2, self.scenario.players + 1):
            nickname = f"Bot{number:02}"
            accept(self.request(f"/rooms/{self.code}/join", data={"nickname": nickname}), nickname)
        self.request(f"/rooms/{self.code}/game/session", expected=401)
        public_room = self.request(f"/rooms/{self.code}")
        require("gameId" in public_room and public_room["gameId"] is None, "new room has a game")
        check_public_room(public_room, custom_rules)

    def alive(self, observer=None):
        entries = self.snapshot(observer or self.players[0])["room"]["players"]
        ids = {entry["id"] for entry in entries if entry["alive"]}
        return [player for player in self.players if player.id in ids]

    def update_roles(self):
        snapshots = [(player, self.snapshot(player)) for player in self.players]
        roles = {player.id: snap["privateRole"]["role"] for player, snap in snapshots}
        mafia_ids = {pid for pid, role in roles.items() if role in MAFIA_ROLES}
        for player, snap in snapshots:
            private = snap["privateRole"]
            require(private["gameId"] == self.game_id, "private role from another game")
            role = roles[player.id]
            team = "MAFIA" if role in MAFIA_ROLES else "NEUTRAL" if role in NEUTRAL_ROLES else "TOWN"
            require(private["team"] == team, "role has incorrect team")
            expected = mafia_ids - {player.id} if player.id in mafia_ids else set()
            require(set(private["mafiaTeammateIds"]) == expected, "invalid private mafia roster")
            require((private["partnerId"] in expected) if roles[player.id] == "SILENCER"
                    else private["partnerId"] is None, "silencer partner visibility is incorrect")
        self.roles = roles
        self.coverage.add("role privacy")
        return snapshots

    def check_distribution(self):
        count = self.scenario.players
        mafia = 1 + sum(count >= limit for limit in (7, 11, 15, 19))
        roles = Counter(self.roles.values())
        require(len(self.roles) == count and self.roles.keys() == {player.id for player in self.players},
                "wrong number of players or assigned roles")
        require(roles.keys() <= ROLE_ACTIONS.keys(), "unknown assigned role")
        if self.scenario.mode == "CLASSIC":
            expected = Counter({"MAFIOSO": mafia, "DETECTIVE": 1})
            if count >= 5:
                expected["DOCTOR"] = 1
            expected["CIVILIAN"] = count - sum(expected.values())
            require(roles == expected, "unexpected CLASSIC distribution")
        else:
            neutral = sum(roles[role] for role in NEUTRAL_ROLES)
            require(sum(roles[role] for role in MAFIA_ROLES) == mafia, "wrong mafia count")
            require(roles["CIVILIAN"] >= 1, "EXTENDED is missing a civilian")
            require(all(amount == 1 for role, amount in roles.items() if role not in BASIC_ROLES),
                    "duplicate specialist")
            require(neutral <= int(count >= 8), "invalid neutral count or threshold")
            require(mafia >= 2 or not (roles["CLEANER"] or roles["SILENCER"]),
                    "partner-dependent mafia specialist has no teammate")
            slots = count - neutral - 1
            max_specialists = min(mafia, 3 if mafia == 1 else 5) + min(8, slots - mafia)
            specialists = count - neutral - roles["MAFIOSO"] - roles["CIVILIAN"]
            require(min((slots + 1) // 2, max_specialists) <= specialists <= max_specialists,
                    "specialist count is outside the global range")
        self.coverage.add("role distribution")

    def reveal(self, previous_id, test_timeout):
        host, observer = self.players[:2]
        check_public_room(self.game_call("/start", data={}))
        public_room = self.request(f"/rooms/{self.code}")
        check_public_room(public_room)
        self.request(f"/rooms/{self.code}/game/debug/roles", expected=404)
        start = self.game_call(player=observer)
        require(set(start) == {"gameId", "phase", "round", "readyPlayerCount", "totalPlayerCount",
                               "roleRevealDeadline", "serverTime"}, "public game state exposed private data")
        require(start["totalPlayerCount"] == len(public_room["players"]) == self.scenario.players,
                "wrong public player count")
        self.game_id = start["gameId"]
        self.round = 1
        require(start["phase"] == "ROLE_REVEAL" and 28 <= seconds_left(start, "roleRevealDeadline") <= 30,
                "role reveal did not begin with a 30s window")
        require(self.game_id != previous_id, "rematch reused game ID")
        snapshots = self.update_roles()
        self.check_distribution()
        for player, snapshot in snapshots:
            target = snapshot["privateRole"].get("executionerTargetId")
            if self.roles[player.id] == "EXECUTIONER":
                require(target in self.roles and self.roles[target] not in MAFIA_ROLES | NEUTRAL_ROLES,
                        "executioner did not receive a town target")
            else:
                require(target is None, "executioner target leaked")
        if previous_id:
            self.game_call("/ready", host, {"gameId": previous_id}, 409)
            self.game_call("/reset", host, {"gameId": previous_id}, 409)
            require(self.game_call(player=observer)["readyPlayerCount"] == 0, "stale readiness was applied")
        for player in self.players[1:] if test_timeout else self.players:
            self.game_call("/ready", player, {"gameId": self.game_id})
        if test_timeout:
            require(self.game_call(player=observer)["phase"] == "ROLE_REVEAL",
                    "role reveal ended with missing confirmation")
            self.log("waiting for 30s role timeout with host inactive")
        else:
            require(self.game_call(player=observer)["phase"] == "NIGHT",
                    "all confirmations did not start night immediately")
        night = self.wait({"NIGHT"}, observer=observer)
        if test_timeout:
            require(instant(night["serverTime"]) >= instant(start["roleRevealDeadline"]),
                    "role reveal timed out before its server deadline")
            resumed = self.snapshot(host)
            require(resumed["game"]["phase"] == "NIGHT" and not resumed["privateRole"]["ready"]
                    and resumed["privateRole"]["role"] == self.roles[host.id]
                    and host in self.alive(observer), "host did not resume with original identity/status")
            self.coverage.update({"role timeout", "inactive host resume"})

    def night(self, previous_id, force_runoff=False):
        first = self.wait({"NIGHT"})
        self.round = first["round"]
        self.update_roles()
        alive = self.alive()
        mafia = [player for player in alive if self.roles[player.id] in MAFIA_ROLES]
        civilians = [player for player in alive if self.roles[player.id] == "CIVILIAN"]
        town_targets = civilians or [player for player in alive if player not in mafia]
        victim = self.rng.choice([p for p in town_targets if self.roles[p.id] != "SERIAL_KILLER"] or town_targets)
        detective = next((p for p in alive if self.roles[p.id] == "DETECTIVE"), None)
        silencer = next((p for p in mafia if self.roles[p.id] == "SILENCER"), None)
        reading = self.snapshot(silencer)["privateRole"] if silencer else {}
        partner_id = reading.get("partnerId")
        if silencer:
            other = next((p.id for p in alive if p not in mafia and p != victim), silencer.id)
            silence_id = {"self": silencer.id, "partner": partner_id, "other": other}[self.scenario.silence]
        else:
            silence_id = None
        investigation = silencer or next((p for p in mafia if p.id == self.former_silencer), mafia[0])
        force_runoff = force_runoff and len(mafia) >= 2
        tied_targets = [victim.id]
        if force_runoff:
            tied_targets.append(next(p.id for p in alive if p not in mafia and p != victim))

        if previous_id and self.round == 1:
            self.action("/night/action", mafia[0], expected=409, gameId=previous_id,
                        actionType="MAFIA_KILL", targetId=victim.id, mafiaVotingRound=1)

        ballot = {}
        non_mafia_actions = {}
        for player in alive:
            state = self.game_call("/night", player)
            actions = {row["actionType"]: row for row in state["actions"]}
            role = self.roles[player.id]
            expected_actions = set() if role == "MIMIC" and self.round > 1 else ROLE_ACTIONS[role]
            require(set(actions) == expected_actions, "night actions differ from assigned role")
            for name, action in actions.items():
                ids = [entry["id"] for entry in action["availableTargets"]]
                eligible = self.players if name == "REVIVE" else alive
                expected_ids = {p.id for p in eligible if name != "REVIVE" or p not in alive}
                require(set(ids) <= expected_ids, "invalid living status of a night target")
                if name == "MAFIA_KILL":
                    require(set(ids) == {p.id for p in alive if p not in mafia}, "incorrect mafia targets")
                    if force_runoff and player not in mafia[:2]:
                        continue
                    target = tied_targets[mafia.index(player)] if force_runoff else victim.id
                    ballot[player.id] = target
                elif name == "SILENCE":
                    require(set(ids) == {p.id for p in alive}, "silencer cannot target every living player")
                    target = silence_id
                elif name == "INVESTIGATE":
                    target = investigation.id
                elif name in {"HEAL", "PROTECT"}:
                    relevant_defense = self.scenario.defense if self.round == 1 else ""
                    target = victim.id if name.lower() == relevant_defense else self.rng.choice(
                        [pid for pid in ids if pid != victim.id]
                    )
                elif name == "MIMIC_TARGET":
                    # Choose the civilian under attack so the full-game path stays predictable.
                    target = victim.id
                elif name == "SUSPICION":
                    target = self.rng.choice(ids)
                else:
                    # The controlled development matrix exercises these specialist effects.
                    continue
                require(target in ids, f"{name} target missing")
                reply = self.action("/night/action", player, actionType=name,
                                    targetId=target, mafiaVotingRound=1)
                require(any(row["actionType"] == name and row["selectedTargetId"] == target
                            for row in reply["actions"]), f"{name} was not saved")
                self.coverage.add(name)
                if name != "MAFIA_KILL":
                    non_mafia_actions[player, name] = target

        for player in alive:
            state = self.game_call("/night", player)
            require(state["mafiaVotes"] == (ballot if player in mafia else {}), "mafia votes leaked or are incomplete")
        for player in self.players:
            if player not in alive:
                state = self.game_call("/night", player)
                require(not state["alive"] and not state["actions"] and not state["mafiaVotes"],
                        "eliminated player has night actions or sees mafia votes")
                self.coverage.add("spectator")

        if force_runoff:
            self.log(f"round {self.round}: waiting for tied mafia vote runoff")
            while True:
                state = self.game_call("/night", mafia[0])
                if state["mafiaVotingRound"] == 2:
                    break
                require(state["mafiaVotingRound"] == 1, "unexpected runoff number")
                time.sleep(min(0.25, self.remaining()))
            require(27 <= seconds_left(state) <= 30, "runoff lacks new 30s window")
            for (player, name), target in non_mafia_actions.items():
                actions = self.game_call("/night", player)["actions"]
                require(any(row["actionType"] == name and row["selectedTargetId"] == target
                            for row in actions), f"{name} was lost during mafia runoff")
            for player in mafia:
                actions = self.game_call("/night", player)["actions"]
                kill = next(row for row in actions if row["actionType"] == "MAFIA_KILL")
                require({row["id"] for row in kill["availableTargets"]} == set(tied_targets)
                        and kill["selectedTargetId"] is None, "runoff did not restrict/reset mafia ballot")
                self.action("/night/action", player, actionType="MAFIA_KILL",
                            targetId=victim.id, mafiaVotingRound=2)
            self.coverage.add("mafia runoff")

        self.wait({"DAY_RESULTS"}, round_number=self.round)
        result = self.game_call("/night/result")
        require(result["gameId"] == self.game_id and result["round"] == self.round, "wrong night result")
        eliminated = {p["id"] for p in result["eliminatedPlayers"]}
        defense = self.scenario.defense if self.round == 1 else ""
        protected = any(name.upper() == defense.upper() and target == victim.id
                        for (_, name), target in non_mafia_actions.items())
        if defense == "heal" and protected:
            require(not eliminated, "doctor did not save the target")
            self.coverage.add("doctor protection")
        elif defense == "protect" and protected:
            bodyguard = next(p for p in alive if self.roles[p.id] == "BODYGUARD")
            require(eliminated == {bodyguard.id}, "bodyguard did not take the victim's place")
            self.coverage.add("bodyguard sacrifice")
        else:
            require(eliminated == {victim.id}, "unexpected mafia kill result")

        require((result["silencedPlayer"] or {}).get("id") == silence_id, "silence outcome differs from choice")
        if silencer:
            self.coverage.add(f"silence {self.scenario.silence}")
        if detective:
            check = self.game_call("/night/investigation", detective)
            require(check["targetId"] == investigation.id
                    and check["mafia"] == (self.roles[investigation.id] in MAFIA_ROLES - {"SILENCER"})
                    and "role" not in check, "detective received incorrect or private role information")
            self.coverage.add("detective negative on silencer" if silencer else "detective positive")
            if investigation.id == self.former_silencer:
                self.coverage.add("detective positive after conversion")
            someone_else = next(p for p in self.players if p != detective)
            self.game_call("/night/investigation", someone_else, expected=403)
        self.coverage.add("mafia vote privacy")
        self.update_roles()
        return partner_id, silence_id

    def morning(self, previous_id, test_timeout):
        alive = self.alive()
        observer = alive[0]
        day = self.game_call("/day", observer)
        require(12 <= seconds_left(day) <= 15, "morning results lack 15s window")
        if previous_id and self.round == 1:
            self.action("/day/confirm", observer, expected=409, gameId=previous_id)
        for player in self.players:
            if player not in alive:
                state = self.game_call("/day", player)
                require(not state["alive"] and not state["canConfirm"], "spectator can confirm morning results")
        for player in alive[1:] if test_timeout else alive:
            self.action("/day/confirm", player)
        if test_timeout:
            require(self.game_call("/day", observer)["phase"] == "DAY_RESULTS",
                    "morning ended without all living confirmations before the deadline")
            self.log("waiting for 15s morning timeout")
        state = self.wait({"DISCUSSION", "GAME_OVER"})
        if test_timeout:
            require(instant(state["serverTime"]) >= instant(day["deadline"]),
                    "morning results timed out before their server deadline")
            self.coverage.add("morning timeout")
        return state["phase"]

    def discuss(self, previous_id, silence_id, natural):
        alive = self.alive()
        mayor = next((p for p in alive if self.roles[p.id] == "MAYOR"), None)
        silenced = next((p for p in alive if p.id == silence_id), None)
        voters = list(dict.fromkeys(p for p in [mayor, silenced, *alive] if p))
        observer = voters[0]
        initial = self.game_call("/day", observer)
        needed = len(alive) // 2 + 1
        require(initial["requiredDiscussionSkipVotes"] == needed, "incorrect majority threshold")
        if previous_id and self.round == 1:
            self.action("/day/discussion-skip", observer, expected=409, gameId=previous_id, skip=True)
        if silenced:
            state = self.game_call("/day", silenced)
            require(state["silenced"] and state["canVoteToSkipDiscussion"], "silenced player lost skip vote")
        spectator = next((p for p in self.players if p not in alive), None)
        if spectator:
            self.action("/day/discussion-skip", spectator, expected=403, skip=True)

        for index, player in enumerate(voters[:needed - 1], start=1):
            reply = self.action("/day/discussion-skip", player, skip=True)
            require(reply["phase"] == "DISCUSSION" and reply["discussionSkipVoteCount"] == index
                    and reply["deadline"] == initial["deadline"], "no majority but discussion timer changed")
        untouched = voters[needed - 1]
        public_count = self.game_call("/day", untouched)
        require(not public_count["votedToSkipDiscussion"]
                and public_count["discussionSkipVoteCount"] == needed - 1
                and not any(key.lower() in {"discussionskipvoters", "discussionskipvotes", "voters"} for key in public_count),
                "discussion votes are not private")
        withdrawn = self.action("/day/discussion-skip", observer, skip=False)
        require(withdrawn["discussionSkipVoteCount"] == needed - 2
                and not withdrawn["votedToSkipDiscussion"] and withdrawn["deadline"] == initial["deadline"],
                "skip withdrawal had no effect or changed the deadline")
        self.coverage.add("skip withdrawal")
        if natural:
            self.log("waiting for original discussion timer after withdrawal")
            voting = self.wait({"VOTING"})
            require(instant(voting["serverTime"]) >= instant(initial["deadline"]),
                    "discussion timed out before its original deadline")
            self.coverage.add("natural discussion timeout")
        else:
            self.action("/day/discussion-skip", observer, skip=True)
            transition = self.action("/day/discussion-skip", untouched, skip=True)
            require(transition["phase"] == "VOTING" and 28 <= seconds_left(transition) <= 30,
                    "majority did not start a new 30s voting window")
            self.coverage.add("majority skip")

    def vote(self, previous_id, partner_id, mafia_win):
        alive = self.alive()
        roles = self.roles
        jester = next((p for p in alive if roles[p.id] == "JESTER"), None)
        partner = next((p for p in alive if p.id == partner_id), None)
        serial = next((p for p in alive if roles[p.id] == "SERIAL_KILLER"), None)
        if mafia_win:
            target = next(p for p in alive if roles[p.id] not in MAFIA_ROLES)
        else:
            target = jester or serial or partner or next(p for p in alive if roles[p.id] in MAFIA_ROLES)
        voters = [p for p in alive if p != target]
        if previous_id and self.round == 1:
            self.action("/day/vote", voters[0], expected=409, gameId=previous_id, targetId=target.id, skip=False)
        spectator = next((p for p in self.players if p not in alive), None)
        if spectator:
            state = self.game_call("/day", spectator)
            require(not state["canVote"], "spectator can vote to eliminate")
            self.action("/day/vote", spectator, expected=403, targetId=target.id, skip=False)
        for player in voters:
            self.action("/day/vote", player, targetId=target.id, skip=False)
        self.action("/day/vote", target, targetId=None, skip=True)
        self.wait({"VOTE_RESULTS"})
        result = self.game_call("/day/vote-result")
        totals = {row["playerId"]: row["votes"] for row in result["candidates"]}
        require(result["outcome"] == "ELIMINATED" and result["eliminatedPlayer"]["id"] == target.id
                and result["submittedVotes"] == len(alive)
                and totals.get(target.id) == sum(2 if roles[p.id] == "MAYOR" else 1 for p in voters),
                "elimination result or vote weight is incorrect")
        self.coverage.add("elimination vote")
        if any(roles[p.id] == "MAYOR" for p in voters):
            self.coverage.add("mayor double vote")
        after = [p for p in alive if p != target]
        wanted = "JESTER" if target == jester else self.expected_winner(after)
        next_phase = self.wait({"NIGHT", "GAME_OVER"})["phase"]
        require((next_phase == "GAME_OVER") == bool(wanted), "winner detection after vote differs from rules")
        if next_phase != "GAME_OVER" and target == partner:
            self.former_silencer = next(p.id for p in alive if roles[p.id] == "SILENCER")
            snapshot = self.snapshot(next(p for p in self.players if p.id == self.former_silencer))
            require(snapshot["privateRole"]["role"] == "MAFIOSO", "silencer did not become a mafioso")
            self.coverage.add("silencer conversion")
        return wanted

    def expected_winner(self, alive):
        if not alive:
            return "DRAW"
        if any(self.roles[p.id] == "SERIAL_KILLER" for p in alive):
            return "SERIAL_KILLER" if len(alive) == 1 else None
        mafia = sum(self.roles[p.id] in MAFIA_ROLES for p in alive)
        return "TOWN" if mafia == 0 else "MAFIA" if mafia >= len(alive) - mafia else None

    def run(self):
        self.create_room()
        previous_id = None
        for index in range(1, self.scenario.games + 1):
            self.deadline = time.monotonic() + self.timeout
            self.former_silencer = None
            started = time.monotonic()
            self.log(f"game {index}/{self.scenario.games}, room {self.code}")
            self.reveal(previous_id, self.scenario.role_timeout and index == 1)
            winner = None
            while winner is None:
                partner_id, silence_id = self.night(previous_id, self.scenario.runoff and self.round == 1 and index == 1)
                phase = self.morning(previous_id, self.scenario.morning_timeout and self.round == 1 and index == 1)
                if phase == "GAME_OVER":
                    winner = self.expected_winner(self.alive())
                    require(winner is not None, "unexpected morning winner")
                    self.coverage.add("morning winner")
                    break
                require(self.expected_winner(self.alive()) is None, "missing morning winner")
                self.discuss(previous_id, silence_id, self.scenario.natural_discussion and index == 1 and self.round == 1)
                winner = self.vote(previous_id, partner_id, self.scenario.mafia_win and index == 1)
                if not winner:
                    self.round += 1

            result = self.game_call("/result")
            require(result["winner"] == winner and result["gameId"] == self.game_id, "unexpected final winner")
            while self.snapshot(self.players[0])["room"]["status"] != "FINISHED":
                time.sleep(min(0.25, self.remaining()))
            if previous_id:
                self.game_call("/reset", data={"gameId": previous_id}, expected=409)
                self.coverage.update({"rematch", "stale game requests"})
            self.completed.append(winner)
            self.log(f"PASS game {index}: winner={winner}, rounds={result['round']}, seconds={time.monotonic() - started:.1f}")
            previous_id = self.game_id
            if index < self.scenario.games:
                self.game_call("/reset", data={"gameId": self.game_id})
                reset = self.snapshot(self.players[0])
                require(reset["room"]["status"] == "WAITING" and reset["game"] is None
                        and all(player["alive"] for player in reset["room"]["players"]), "reset left stale state")
        self.log("coverage: " + ", ".join(sorted(self.coverage)))


def verify_custom(url, seed, timeout):
    simulation = Simulation(url, Scenario(5, "CUSTOM"), seed, timeout)
    statuses = dict.fromkeys(ROLE_ACTIONS.keys() - BASIC_ROLES, "OFF")
    statuses.update(FRAMER="REQUIRED", INFORMANT="REQUIRED")
    rules = {"mafiaCount": 2, "roleStatuses": statuses}
    expected_rules = {**rules, "nightSeconds": 30, "votingSeconds": 30,
                      "revealRoleOnElimination": False, "allowDiscussionSkip": True, "allowEliminationSkip": True}
    created = simulation.request("/rooms", data={
        "nickname": "Host",
        "maxPlayers": 12,
        "discussionTime": 60,
        "gameMode": "CUSTOM",
        "customRules": rules,
    }, expected=201)
    check_public_room(created["room"], expected_rules)
    simulation.code = created["room"]["code"]
    path = f"/rooms/{simulation.code}"
    host = Player(created["playerId"], "Host", created["sessionToken"])
    simulation.players.append(host)

    def join(index):
        nickname = f"Guest {index}"
        reply = simulation.request(f"{path}/join", data={"nickname": nickname})
        simulation.players.append(Player(reply["playerId"], nickname, reply["sessionToken"]))

    for index in range(1, 4):
        join(index)
    simulation.game_call("/start", data={}, expected=409)
    waiting = simulation.request(path)
    check_public_room(waiting, expected_rules)
    require(waiting["status"] == "WAITING" and waiting["gameId"] is None, "rejected start changed room")
    join(4)

    def start(previous_id=None):
        room = simulation.game_call("/start", data={})
        check_public_room(room, expected_rules)
        check_public_room(simulation.request(path), expected_rules)
        game_id = room["gameId"]
        require(game_id and game_id != previous_id, "start returned an old or missing game ID")
        public_game = simulation.game_call(player=simulation.players[1])
        require(set(public_game) == {"gameId", "phase", "round", "readyPlayerCount",
                                    "totalPlayerCount", "roleRevealDeadline", "serverTime"},
                "public game exposed private state")
        require(public_game["gameId"] == game_id and public_game["totalPlayerCount"] == 5
                and public_game["phase"] == "ROLE_REVEAL", "start did not use the actual roster")
        simulation.request(f"{path}/game/my-role", expected=401)
        roles = {player.id: simulation.game_call("/my-role", player) for player in simulation.players}
        require(Counter(card["role"] for card in roles.values()) == Counter(FRAMER=1, INFORMANT=1, CIVILIAN=3),
                "invalid CUSTOM composition")
        mafia = {player_id for player_id, card in roles.items() if card["role"] in MAFIA_ROLES}
        for player_id, card in roles.items():
            expected = mafia - {player_id} if player_id in mafia else set()
            require(card["gameId"] == game_id and set(card["mafiaTeammateIds"]) == expected,
                    "private role response exposed another role or the wrong team")
        return game_id, mafia

    simulation.game_id, mafia = start()
    for player in simulation.players:
        simulation.game_call("/ready", player, {"gameId": simulation.game_id})
    victim = next(player for player in simulation.players if player.id not in mafia)
    simulation.round = 1
    for player in simulation.players:
        if player.id in mafia:
            simulation.action("/night/action", player, actionType="MAFIA_KILL",
                              targetId=victim.id, mafiaVotingRound=1)
    simulation.wait({"DAY_RESULTS"})
    for player in simulation.players:
        if player != victim:
            simulation.action("/day/confirm", player)
    simulation.wait({"GAME_OVER"})
    require(simulation.game_call("/result")["winner"] == "MAFIA", "expected mafia parity")
    while simulation.request(path)["status"] != "FINISHED":
        time.sleep(min(0.25, simulation.remaining()))

    reset = simulation.game_call("/reset", data={"gameId": simulation.game_id})
    check_public_room(reset, expected_rules)
    require(reset["status"] == "WAITING" and reset["gameId"] is None
            and all(player["alive"] for player in reset["players"]), "rematch left stale state")
    start(simulation.game_id)
    simulation.game_call("/ready", host, {"gameId": simulation.game_id}, expected=409)
    simulation.log("PASS create, rejected start, roster correction, private roles and rematch")



def verify_custom_phases(url, seed, timeout, enabled):
    simulation = Simulation(url, Scenario(6, "CUSTOM"), seed, timeout)
    statuses = dict.fromkeys(ROLE_ACTIONS.keys() - BASIC_ROLES, "OFF")
    statuses["FRAMER"] = "REQUIRED"
    rules = {"mafiaCount": 1, "roleStatuses": statuses, "nightSeconds": 15, "votingSeconds": 15,
             "revealRoleOnElimination": enabled, "allowDiscussionSkip": enabled, "allowEliminationSkip": enabled}
    simulation.create_room(rules)
    room = simulation.game_call("/start", data={})
    check_public_room(room, rules)
    simulation.game_id = room["gameId"]
    simulation.round = 1
    cards = {player: simulation.game_call("/my-role", player) for player in simulation.players}
    mafia = next(player for player, card in cards.items() if card["role"] == "FRAMER")
    victim = next(player for player in cards if player != mafia)

    for player in simulation.players:
        simulation.game_call("/ready", player, {"gameId": simulation.game_id})
    night = simulation.game_call("/night", mafia)
    require(13 <= seconds_left(night) <= 15, "incorrect CUSTOM night window")
    simulation.action("/night/action", mafia, actionType="MAFIA_KILL", targetId=victim.id, mafiaVotingRound=1)
    simulation.wait({"DAY_RESULTS"})
    morning = simulation.game_call("/night/result")
    require(len(morning["eliminatedPlayers"]) == 1, "expected one night elimination")
    eliminated = morning["eliminatedPlayers"][0]
    require(eliminated["id"] == victim.id, "unexpected night elimination")
    require((eliminated.get("role") == "CIVILIAN") if enabled else "role" not in eliminated,
            "night reveal did not respect the option")
    check_public_room(simulation.request(f"/rooms/{simulation.code}"), rules)

    alive = [player for player in simulation.players if player != victim]
    for player in alive:
        simulation.action("/day/confirm", player)
    discussion = simulation.game_call("/day", mafia)
    require(58 <= seconds_left(discussion) <= 60 and discussion["allowDiscussionSkip"] == enabled,
            "incorrect CUSTOM discussion window or option")
    if enabled:
        for player in alive[:len(alive) // 2 + 1]:
            simulation.action("/day/discussion-skip", player, skip=True)
    else:
        simulation.action("/day/discussion-skip", mafia, expected=403, skip=True)
        voting_phase = simulation.wait({"VOTING"})
        require(instant(voting_phase["serverTime"]) >= instant(discussion["deadline"]),
                "disabled discussion skip shortened the phase")

    voting = simulation.game_call("/day", mafia)
    require(13 <= seconds_left(voting) <= 15 and voting["allowEliminationSkip"] == enabled,
            "incorrect CUSTOM voting window or option")
    if enabled:
        simulation.action("/day/vote", mafia, skip=True, targetId=None)
    else:
        simulation.action("/day/vote", mafia, expected=403, skip=True, targetId=None)
        target = next(player for player in alive if player != mafia)
        simulation.action("/day/vote", mafia, skip=False, targetId=target.id)
    for player in alive:
        if player != mafia:
            simulation.action("/day/vote", player, skip=False, targetId=mafia.id)
    results = simulation.game_call("/day", mafia)
    require(results["phase"] == "VOTE_RESULTS" and 8 <= seconds_left(results) <= 10,
            "all ballots should trigger the full results window")
    result = simulation.game_call("/day/vote-result")
    eliminated = result["eliminatedPlayer"]
    require(eliminated["id"] == mafia.id and result["outcome"] == "ELIMINATED", "unexpected day elimination")
    require((eliminated.get("role") == "FRAMER") if enabled else "role" not in eliminated,
            "day reveal did not respect the option")
    require(all("role" not in candidate for candidate in result["candidates"]), "candidate role leaked")
    simulation.log(f"PASS phase options {'on' if enabled else 'off'}")



def verify_departures(url, seed, timeout):
    sim = Simulation(url, Scenario(5, "CLASSIC"), seed, timeout)
    sim.create_room()
    host, absent, successor, *others = sim.players
    path = f"/rooms/{sim.code}"
    sim.request(f"{path}/presence", expected=401, method="POST")
    sim.request(f"{path}/presence", successor, expected=204, method="POST")
    sim.game_id = sim.game_call("/start", data={})["gameId"]
    body = {"gameId": sim.game_id}
    for _ in range(2):
        sim.game_call("/leave", host, body, expected=202)
    sim.game_call("/session", host, expected=401)
    sim.request(f"{path}/presence", host, expected=401, method="POST")
    sim.request(f"{path}/join", data={"nickname": "Late player"}, expected=409)
    pending = sim.request(path)
    check_public_room(pending)
    require([p["id"] for p in pending["players"] if p["host"]] == [successor.id],
            "host did not transfer to the fresh member")
    for player in [absent, *others]:
        sim.game_call("/leave", player, body, expected=202)
    sim.game_call("/ready", successor, body)
    sim.wait({"GAME_OVER"}, observer=successor)
    while sim.request(path)["status"] != "FINISHED":
        time.sleep(min(0.25, sim.remaining()))
    finished = sim.request(path)
    departures = [p for p in finished["players"] if p.get("departed")]
    require(len(departures) == 4 and all(not p["alive"] and
            set(p) == {"id", "nickname", "host", "alive", "departed"} for p in departures),
            "public departure status missing or contains private data")
    result = sim.game_call("/result", successor)
    sim.game_call("/leave", host, body, expected=202)
    require(sim.game_call("/result", successor) == result, "repeat departure changed locked result")
    reset = sim.game_call("/reset", successor, body)
    require(reset["status"] == "WAITING" and len(reset["players"]) == 1,
            "new host could not reset or old memberships survived")
    edited = sim.request(f"{path}/game/settings", successor, {
        "maxPlayers": 6, "discussionTime": 120, "gameMode": "CLASSIC",
    }, method="PUT")
    require(edited["settings"]["maxPlayers"] == 6, "new host could not update settings")
    for player in [host, absent, *others]:
        joined = sim.request(f"{path}/join", data={"nickname": player.nickname})
        require(joined["playerId"] != player.id, "rejoining reused old identity")
    rematch = sim.game_call("/start", successor, {})
    require(rematch["gameId"] != sim.game_id, "rematch reused game ID")
    sim.game_call("/session", host, expected=401)
    sim.game_call("/leave", successor, body, expected=409)
    sim.log("PASS presence, departure, host transfer, privacy, reset and rejoin")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", default="http://127.0.0.1:18080/api")
    run_mode = parser.add_mutually_exclusive_group()
    run_mode.add_argument("--suite", action="store_true", help="Run the 8-scenario integration matrix")
    run_mode.add_argument("--custom", action="store_true", help="Run the CUSTOM start and rematch scenario")
    run_mode.add_argument("--custom-phases", action="store_true", help="Verify CUSTOM phase durations and options")
    run_mode.add_argument("--departures", action="store_true", help="Verify production departure and presence")
    parser.add_argument("--players", type=int, choices=range(4, 21), default=8)
    parser.add_argument("--mode", choices=("CLASSIC", "EXTENDED"), default="EXTENDED")
    parser.add_argument("--games", type=int, help="Games per room, including rematches")
    parser.add_argument("--seed", type=int, default=20261127)
    parser.add_argument("--timeout", type=float, default=420, help="Maximum seconds per game")
    parser.add_argument("--workers", type=int, default=8, help="Maximum simultaneous rooms in suite")
    args = parser.parse_args()
    if not math.isfinite(args.timeout) or args.timeout <= 0 or args.workers < 1 or (args.games is not None and args.games < 1):
        parser.error("timeout, workers and games must be positive")
    if args.departures:
        try:
            verify_departures(args.base_url, args.seed, args.timeout)
        except (AssertionError, KeyError, ValueError) as error:
            print(f"FAIL departure: {error}", flush=True)
            return 1
        return 0
    if args.custom:
        try:
            verify_custom(args.base_url, args.seed, args.timeout)
        except (AssertionError, KeyError, ValueError) as error:
            print(f"FAIL CUSTOM: {error}", flush=True)
            return 1
        return 0
    if args.custom_phases:
        try:
            with ThreadPoolExecutor(max_workers=2) as executor:
                jobs = [executor.submit(verify_custom_phases, args.base_url, args.seed, args.timeout, enabled)
                        for enabled in (True, False)]
                for job in jobs:
                    job.result()
        except (AssertionError, KeyError, ValueError) as error:
            print(f"FAIL CUSTOM phases: {error}", flush=True)
            return 1
        return 0
    if args.suite:
        scenarios = SUITE
    else:
        scenarios = (next((scenario for scenario in SUITE if
                          (scenario.players, scenario.mode) == (args.players, args.mode)),
                         Scenario(args.players, args.mode)),)
    if args.games is not None:
        scenarios = tuple(replace(scenario, games=args.games) for scenario in scenarios)

    simulations = [Simulation(args.base_url, scenario, args.seed, args.timeout) for scenario in scenarios]

    def run(simulation):
        simulation.deadline = time.monotonic() + simulation.timeout
        simulation.run()

    failed = 0
    with ThreadPoolExecutor(max_workers=min(args.workers, len(simulations))) as executor:
        tasks = {executor.submit(run, simulation): simulation for simulation in simulations}
        for task in as_completed(tasks):
            simulation = tasks[task]
            try:
                task.result()
            except Exception as error:
                failed += 1
                simulation.log(f"FAIL room={simulation.code} round={simulation.round}: {error}")
    total = sum(len(simulation.completed) for simulation in simulations)
    planned = sum(simulation.scenario.games for simulation in simulations)
    print(f"SUMMARY completed={total}/{planned}, failed_scenarios={failed}", flush=True)
    return int(failed > 0)


if __name__ == "__main__":
    raise SystemExit(main())
