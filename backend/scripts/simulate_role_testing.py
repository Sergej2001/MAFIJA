"""Local device-testing simulator with server-side, UUID-bound role fixtures."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import stat
import time
from urllib.error import URLError
from uuid import UUID

import simulate_players as api
from simulator_sessions import REPOSITORY, SessionStore, check_permissions, write_private_json


BASE_URL = f"http://127.0.0.1:{int(os.environ.get('MAFIJA_ROLE_TEST_PORT', '8082'))}/api/rooms"
DEFAULT_ROOT = Path.home() / ".local" / "state" / "mafija-role-testing"
MAFIA = {"MAFIOSO", "SILENCER", "CLEANER", "FRAMER", "INFORMANT", "HYPNOTIST"}
TOWN = {"CIVILIAN", "DETECTIVE", "DOCTOR", "BODYGUARD", "MAYOR", "JOURNALIST", "JAILOR", "SHERIFF", "PRIEST"}
ACTIONS = {
    "MAFIOSO": {"MAFIA_KILL"}, "SILENCER": {"MAFIA_KILL", "SILENCE"},
    "CLEANER": {"MAFIA_KILL", "CLEAN"}, "FRAMER": {"MAFIA_KILL", "FRAME"},
    "INFORMANT": {"MAFIA_KILL", "INFORM"}, "DETECTIVE": {"INVESTIGATE"},
    "JOURNALIST": {"COMPARE_TEAMS"}, "DOCTOR": {"HEAL"}, "BODYGUARD": {"PROTECT"},
    "HYPNOTIST": {"MAFIA_KILL", "HYPNOTIZE"}, "JAILOR": {"JAIL"},
    "PRIEST": {"REVIVE"}, "MIMIC": {"MIMIC_TARGET"},
    "SHERIFF": {"SHERIFF_ATTACK"}, "SERIAL_KILLER": {"SERIAL_ATTACK"},
    "CIVILIAN": {"SUSPICION"}, "MAYOR": {"SUSPICION"}, "JESTER": {"SUSPICION"}, "EXECUTIONER": set(),
}


def validate_plan(plan):
    if not isinstance(plan, dict) or not isinstance(plan.get("bots"), list):
        raise ValueError("Provide a human and a list of bots in the scenario.")
    players = [plan.get("human"), *plan["bots"]]
    if not 4 <= len(players) <= 20:
        raise ValueError("The scenario must contain 4 to 20 players including the human.")
    for player in players:
        if not isinstance(player, dict) or not isinstance(player.get("nickname"), str):
            raise ValueError("Each player needs a nickname and a supported role.")
        name = player["nickname"]
        if name != name.strip() or not 2 <= len(name) <= 20 or player.get("role") not in ACTIONS:
            raise ValueError("Use 2–20 character nicknames and supported roles.")
    names = [entry["nickname"] for entry in players]
    roles = [entry["role"] for entry in players]
    special = [role for role in roles if role not in {"MAFIOSO", "CIVILIAN"}]
    mafia = sum(role in MAFIA for role in roles)
    if len({name.casefold() for name in names}) != len(names):
        raise ValueError("Player nicknames must be distinct.")
    if not 1 <= mafia <= (len(players) - 1) // 2 or not any(role in TOWN for role in roles):
        raise ValueError("Use at least one town player and a mafia count below parity.")
    if sum(role in {"JESTER", "SERIAL_KILLER", "EXECUTIONER", "MIMIC"} for role in roles) > 1:
        raise ValueError("A room may have at most one neutral role.")
    if len(set(special)) != len(special) or ("SILENCER" in roles and mafia < 2):
        raise ValueError("Special roles must be unique, and the Silencer needs a mafia partner.")

    manual = plan.get("manualPlayers", [])
    bot_names = {entry["nickname"] for entry in plan["bots"]}
    if (not isinstance(manual, list) or not all(isinstance(name, str) for name in manual)
            or not set(manual) < bot_names):
        raise ValueError("Manual players must use scenario nicknames and leave at least one automated player.")

    overrides = plan.get("firstNight", {})
    seed = plan.get("seed", 20261127)
    if not isinstance(overrides, dict) or type(seed) is not int:
        raise ValueError("firstNight must be an object and seed must be an integer.")
    bot_roles = {bot["nickname"]: bot["role"] for bot in plan["bots"]}
    for nickname, actions in overrides.items():
        if nickname not in bot_roles or not isinstance(actions, dict):
            raise ValueError("First-night choices must belong to configured bots.")
        for action, targets in actions.items():
            size = 2 if action == "COMPARE_TEAMS" else 1
            if (action not in ACTIONS[bot_roles[nickname]] or not isinstance(targets, list)
                    or len(targets) not in (0, size)
                    or any(not isinstance(name, str) or name not in names for name in targets)
                    or len(set(targets)) != len(targets)):
                raise ValueError("Invalid first-night action or target count.")
            allowed = {
                name for name, role in zip(names, roles)
                if (role not in MAFIA if action in {"MAFIA_KILL", "FRAME", "INFORM", "HYPNOTIZE"}
                    else role in MAFIA and name != nickname if action == "CLEAN"
                    else name != nickname or action in {"HEAL", "SILENCE"})
            }
            if not set(targets) <= allowed:
                raise ValueError("A first-night choice violates that action's targeting rules.")
    later = plan.get("laterNight", {})
    if not isinstance(later, dict):
        raise ValueError("laterNight must map round numbers to bot choices.")
    for round_key, round_choices in later.items():
        if not round_key.isdecimal() or int(round_key) < 2 or not isinstance(round_choices, dict):
            raise ValueError("Invalid later night round.")
        for bot, actions in round_choices.items():
            if bot not in bot_roles or not isinstance(actions, dict):
                raise ValueError("Later choices must belong to bots.")
            for action, targets in actions.items():
                size = 2 if action == "COMPARE_TEAMS" else 1
                if (action not in set().union(*ACTIONS.values()) or not isinstance(targets, list)
                        or len(targets) not in (0, size) or any(name not in names for name in targets)
                        or len(set(targets)) != len(targets)):
                    raise ValueError("Invalid later night action or target count.")
    target = plan.get("executionerTarget")
    if target is not None and ("EXECUTIONER" not in roles or target not in names
                               or roles[names.index(target)] not in TOWN):
        raise ValueError("An Executioner fixture target must be a town player in the roster.")
    votes = plan.get("firstDayVotes", {})
    if not isinstance(votes, dict) or any(
        bot not in bot_roles or (target is not None and (target == bot or target not in names))
        for bot, target in votes.items()
    ):
        raise ValueError("First-day votes must name a bot and a different player, or null to skip.")
    later_votes = plan.get("laterDayVotes", {})
    if not isinstance(later_votes, dict) or any(
        not round_key.isdecimal() or int(round_key) < 2 or not isinstance(ballots, dict)
        or any(bot not in bot_roles or (target is not None and (target == bot or target not in names))
               for bot, target in ballots.items())
        for round_key, ballots in later_votes.items()
    ):
        raise ValueError("Later-day votes must map rounds to valid bot targets or null.")
    if type(plan.get("autoDiscussionSkip", True)) is not bool:
        raise ValueError("autoDiscussionSkip must be a boolean.")
    preset = plan.get("customSettings")
    if preset is not None:
        custom_room_settings(roles, preset)
    runoffs = plan.get("firstNightRunoff", {})
    non_mafia = {name for name, role in zip(names, roles) if role not in MAFIA}
    if not isinstance(runoffs, dict) or any(
        voting_round not in {"2", "3"} or not isinstance(ballots, dict) or any(
            bot_roles.get(bot) not in MAFIA or not isinstance(target, str) or target not in non_mafia
            for bot, target in ballots.items())
        for voting_round, ballots in runoffs.items()
    ):
        raise ValueError("First-night runoffs must map round 2 or 3 to bot mafia ballots.")
    return {**plan, "firstNight": overrides, "firstDayVotes": votes, "seed": seed}


def custom_room_settings(roles, preset):
    timers = {"discussionTime": {60, 120, 180, 300}, "nightSeconds": {15, 30, 45, 60},
              "votingSeconds": {15, 30, 45, 60}}
    flags = {"revealRoleOnElimination", "allowDiscussionSkip", "allowEliminationSkip"}
    if (not isinstance(preset, dict) or set(preset) != set(timers) | flags
            or any(type(preset[field]) is not int or preset[field] not in allowed for field, allowed in timers.items())
            or any(type(preset[field]) is not bool for field in flags)):
        raise ValueError("Specify valid CUSTOM timers and all three rule flags.")
    return {
        "gameMode": "CUSTOM", "discussionTime": preset["discussionTime"],
        "customRules": {
            **{field: preset[field] for field in (set(timers) | flags) - {"discussionTime"}},
            "mafiaCount": sum(role in MAFIA for role in roles),
            "roleStatuses": {role: "REQUIRED" if role in roles else "OFF"
                             for role in ACTIONS if role not in {"MAFIOSO", "CIVILIAN"}},
        },
    }


def scenario_room_settings(plan):
    preset = plan.get("customSettings")
    if preset is None:
        return {"gameMode": "EXTENDED", "discussionTime": 60}
    roles = [player["role"] for player in [plan["human"], *plan["bots"]]]
    return custom_room_settings(roles, preset)



def ranked_targets(targets, seed, *scope):
    def rank(player):
        key = json.dumps([seed, *scope, player["nickname"]], ensure_ascii=False)
        return hashlib.sha256(key.encode("utf-8")).digest()
    return sorted(targets, key=rank)


def night_targets(action, nickname, plan, round_number, voting_round):
    action_type = action["actionType"]
    available = action["availableTargets"]
    schedule = plan["firstNight"] if round_number == 1 else plan.get("laterNight", {}).get(str(round_number), {})
    explicit = schedule.get(nickname, {})
    if round_number == 1 and action_type == "MAFIA_KILL" and voting_round > 1:
        runoff = plan.get("firstNightRunoff", {}).get(str(voting_round), {})
        if nickname in runoff:
            return [target["id"] for target in available if target["nickname"] == runoff[nickname]]
    if voting_round == 1 and action_type in explicit:
        by_name = {target["nickname"]: target["id"] for target in available}
        names = explicit[action_type]
        return [by_name[name] for name in names] if all(name in by_name for name in names) else []
    size = 2 if action_type == "COMPARE_TEAMS" else 1
    if len(available) < size:
        return []
    actor = "shared" if action_type == "MAFIA_KILL" else nickname
    return [player["id"] for player in ranked_targets(
        available, plan["seed"], round_number, voting_round, action_type, actor
    )[:size]]


def prepare_room(room, plan, store):
    state = store.load()
    host_name = plan["human"]["nickname"]
    manual_names = set(plan.get("manualPlayers", []))
    expected = {entry["nickname"] for entry in plan["bots"]} - manual_names
    current = {player["id"]: player for player in room["players"]}
    hosts = [player for player in current.values() if player["host"]]
    if len(hosts) != 1:
        raise RuntimeError("Expected exactly one room host.")
    host = hosts[0]
    allowed_hosts = {host_name} | (manual_names if state is not None else set())
    if host["nickname"] not in allowed_hosts:
        raise RuntimeError("Create the room on the phone with the exact human nickname from the scenario.")
    phone_names = manual_names | {host_name}
    phone_ids = {player["nickname"]: player["id"] for player in current.values()
                 if player["nickname"] in phone_names}
    if set(phone_ids) != phone_names:
        raise RuntimeError("Join the named phone players before starting the simulator.")
    if state is None:
        if room["status"] != "WAITING" or len(current) != len(phone_ids):
            raise RuntimeError("Use a new WAITING room with only the required phone players, or the original saved bot sessions.")
        if "customSettings" in plan and any(
            room["settings"].get(key) != value for key, value in scenario_room_settings(plan).items()
        ):
            raise RuntimeError("Set the CUSTOM timers, options and required roles from the scenario before joining bots.")
        state = {"roomId": room["id"], "count": len(expected), "bots": [], "pending": None, "plan": plan}
    if state["roomId"] != room["id"] or validate_plan(state.get("plan", {})) != plan:
        raise RuntimeError("Use the same scenario for this room, or create a new room.")

    bots = state["bots"]
    known = {bot["id"] for bot in bots}
    if any(bot["nickname"] not in expected or bot["id"] not in current
           or current[bot["id"]]["nickname"] != bot["nickname"] for bot in bots):
        raise RuntimeError("A saved bot is missing from the roster. Create a new room.")
    if set(current) != known | set(phone_ids.values()):
        raise RuntimeError("The roster contains an unclaimed player. Use a new room to avoid duplicate joins.")
    if room["settings"]["maxPlayers"] < len(expected) + len(phone_ids):
        raise RuntimeError("The room has too few slots for this scenario.")
    if len(bots) < len(expected) and room["status"] != "WAITING":
        raise RuntimeError("Bring all bots into the lobby before starting the game.")

    saved = {bot["nickname"] for bot in bots}
    for entry in plan["bots"]:
        nickname = entry["nickname"]
        if nickname in saved or nickname in phone_ids:
            continue
        state["pending"] = nickname
        store.save(state)
        _, joined = api.request(f"/{api.code}/join", method="POST", data={"nickname": nickname})
        if joined["room"]["id"] != room["id"]:
            raise RuntimeError("The room changed while joining.")
        bots.append({"nickname": nickname, "id": joined["playerId"], "token": joined["sessionToken"]})
        state["pending"] = None
        store.save(state)

    for bot in bots:
        if api.get_session(bot)["room"]["id"] != room["id"]:
            raise RuntimeError("A saved bot session does not belong to this room.")

    roles_by_name = {entry["nickname"]: entry["role"] for entry in plan["bots"]}
    fixture = {"roomId": room["id"], "hostId": host["id"],
               "roles": {bot["id"]: roles_by_name[bot["nickname"]] for bot in bots}}
    roles_by_name[host_name] = plan["human"]["role"]
    fixture["roles"].update({player_id: roles_by_name[name] for name, player_id in phone_ids.items()})
    if plan.get("executionerTarget") is not None:
        ids_by_name = {bot["nickname"]: bot["id"] for bot in bots} | phone_ids
        fixture["executionerTargetId"] = ids_by_name[plan["executionerTarget"]]
    return state, fixture


def play_night(game, living_bots, plan):
    for bot in living_bots:
        state = api.get_night(bot)
        if not state or not state["canAct"] or (state["gameId"], state["round"]) != (game["gameId"], game["round"]):
            continue
        for action in state["actions"]:
            if action.get("locked") or action["selectedTargetId"] is not None or action.get("selectedTargetIds"):
                continue
            targets = night_targets(action, bot["nickname"], plan, game["round"], state["mafiaVotingRound"])
            if not targets:
                continue
            data = {"gameId": game["gameId"], "round": game["round"], "actionType": action["actionType"],
                    "targetId": targets[0], "mafiaVotingRound": state["mafiaVotingRound"]}
            if len(targets) == 2:
                data["secondTargetId"] = targets[1]
            status, _ = api.request(f"/{api.code}/game/night/action", method="POST",
                                    token=bot["token"], data=data, expected=(200, 409))
            if status == 409:
                return


def play_day(game, living_bots, plan):
    commands = {
        "DAY_RESULTS": ("confirm", "canConfirm"),
        "DISCUSSION": ("discussion-skip", "canVoteToSkipDiscussion"),
        "VOTING": ("vote", "canVote"),
    }
    command, permission = commands[game["phase"]]
    if command == "discussion-skip" and not plan.get("autoDiscussionSkip", True):
        return
    for bot in living_bots:
        state = api.get_day(bot)
        if (state["gameId"], state["round"], state["phase"]) != (game["gameId"], game["round"], game["phase"]):
            return
        if not state[permission]:
            continue
        data = {"gameId": game["gameId"], "round": game["round"]}
        if command == "discussion-skip":
            if state["votedToSkipDiscussion"]:
                continue
            data["skip"] = True
        elif command == "vote":
            if state["voted"]:
                continue
            choices = ranked_targets(state["availableTargets"], plan["seed"], "day", game["round"], bot["nickname"])
            round_votes = plan.get("laterDayVotes", {}).get(str(game["round"]))
            if round_votes is None:
                round_votes = plan["firstDayVotes"] if game["round"] == 1 or plan.get("repeatDayVotes", False) else {}
            if bot["nickname"] in round_votes:
                target = round_votes[bot["nickname"]]
                choices = [player for player in choices if player["nickname"] == target]
            if not choices and state.get("allowEliminationSkip") is False:
                continue
            data.update(skip=not choices, targetId=choices[0]["id"] if choices else None)
        status, _ = api.request(f"/{api.code}/game/day/{command}", method="POST",
                                token=bot["token"], data=data, expected=(200, 409))
        if status == 409:
            return


def run(state, plan):
    bots = state["bots"]
    previous = None
    started = False
    roles = {bot["nickname"]: bot["role"] for bot in plan["bots"]}
    while True:
        try:
            snapshot = api.get_session(bots[0])
            room = snapshot["room"]
            if room["id"] != state["roomId"]:
                raise RuntimeError("The room changed. Create a new test lobby.")
            game = snapshot["game"]
            phase = game["phase"] if game else room["status"]
            key = (game["gameId"], game["round"], phase) if game else (phase,)
            if key != previous:
                api.log(f"Room {api.code} · {phase}" + (f" · round {game['round']}" if game else ""))
                previous = key
            if phase == "WAITING" and started and plan.get("manualPlayers"):
                api.log("Returned to lobby. Stop using this controlled roster for the next game.")
                return
            if phase == "ROLE_REVEAL":
                started = True
                snapshots = [(bot, api.get_session(bot)) for bot in bots]
                if all(current["game"] and current["game"]["gameId"] == game["gameId"] for _, current in snapshots):
                    if any(current["privateRole"]["role"] != roles[bot["nickname"]] for bot, current in snapshots):
                        raise RuntimeError("Controlled roles were not assigned. Check the development launcher.")
                    api.confirm_bot_roles(game["gameId"], snapshots)
            elif phase in {"NIGHT", "DAY_RESULTS", "DISCUSSION", "VOTING"}:
                alive = {player["id"] for player in room["players"] if player["alive"]}
                living = [bot for bot in bots if bot["id"] in alive]
                if phase == "NIGHT":
                    play_night(game, living, plan)
                else:
                    play_day(game, living, plan)
        except api.ApiError as error:
            if error.status < 500 and error.status != 409:
                raise
        except (URLError, TimeoutError):
            pass
        time.sleep(api.POLL_INTERVAL)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--room", required=True, help="Existing six-digit lobby code from the phone.")
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--config", type=Path, help="Local JSON scenario.")
    source.add_argument("--bot-roles", nargs="+", help="CLI roster with bots named Bot 01, Bot 02, etc.")
    parser.add_argument("--human-role", help="Required with --bot-roles.")
    parser.add_argument("--human-name", default="Tester")
    parser.add_argument("--seed", type=int)
    parser.add_argument("--state-dir", type=Path, default=DEFAULT_ROOT / "sessions")
    options = parser.parse_args()
    api.BASE_URL = BASE_URL
    api.code = options.room
    try:
        if len(api.code) != 6 or not api.code.isascii() or not api.code.isdigit():
            raise ValueError("The room code must have six digits.")
        if options.config:
            plan = json.loads(options.config.read_text(encoding="utf-8"))
        else:
            plan = {"human": {"nickname": options.human_name, "role": options.human_role},
                    "bots": [{"nickname": f"Bot {index:02d}", "role": role}
                             for index, role in enumerate(options.bot_roles, 1)]}
        plan = validate_plan(plan)
        if options.seed is not None:
            plan["seed"] = options.seed

        fixture_dir = Path(os.environ.get("MAFIJA_ROLE_TEST_DIR", DEFAULT_ROOT / "rooms")).expanduser().resolve()
        if fixture_dir == REPOSITORY or REPOSITORY in fixture_dir.parents:
            raise RuntimeError("Keep local role fixtures outside the Git repository.")
        check_permissions(fixture_dir.stat(), stat.S_ISDIR)
        store = SessionStore(options.state_dir, BASE_URL, api.code)
        with store.locked():
            state, fixture = prepare_room(api.get_room(), plan, store)
            write_private_json(fixture_dir / f"{UUID(fixture['roomId'])}.json", fixture)
            api.log(f"Room {api.code} prepared with {state['count']} bots. Start the game or rematch on your phone.")
            run(state, plan)
    except KeyboardInterrupt:
        api.log("Stopped. Bot sessions are saved locally.")
        return 0
    except (RuntimeError, OSError, ValueError, TypeError) as error:
        api.log(f"Simulator stopped: {error}")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
