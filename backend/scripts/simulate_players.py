import argparse
import json
import time
import random
import urllib.request
import urllib.error
from pathlib import Path

from simulator_sessions import DEFAULT_STATE_DIR, SessionStore

BASE_URL = "http://localhost:8080/api/rooms"

POLL_INTERVAL = 0.5

BOT_NAMES = [
    "Nikola",
    "Ana",
    "Stefan",
    "Milica",
    "Petar"
]

bots = []

code = None

completed_actions = set()

scheduled_actions = {}


def log(message):

    print(message, flush=True)


class ApiError(RuntimeError):

    def __init__(self, method, path, status):
        super().__init__(f"{method} {path}: HTTP {status}")
        self.status = status


def request(
    path,
    method="GET",
    data=None,
    token=None,
    expected=(200, 201, 204)
):

    headers = {
        "Content-Type": "application/json"
    }

    if token:
        headers["X-Session-Token"] = token

    body = (
        json.dumps(data).encode("utf-8")
        if data is not None
        else None
    )

    req = urllib.request.Request(
        BASE_URL + path,
        data=body,
        headers=headers,
        method=method
    )

    try:

        with urllib.request.urlopen(
            req,
            timeout=10
        ) as response:

            status = response.status
            content = response.read()

    except urllib.error.HTTPError as error:

        status = error.code
        content = error.read()

    try:

        result = (
            json.loads(content)
            if content
            else None
        )

    except (ValueError, TypeError):

        result = content.decode(
            "utf-8",
            errors="replace"
        )

    if status not in expected:

        raise ApiError(method, path, status)

    return status, result


def get_room():

    _, room = request(
        f"/{code}"
    )

    return room


def get_night(bot):

    status, state = request(
        f"/{code}/game/night",
        token=bot["token"],
        expected=(200, 409)
    )

    return state if status == 200 else None


def get_day(bot):

    _, state = request(
        f"/{code}/game/day",
        token=bot["token"]
    )

    return state


def get_living_bots():

    alive_ids = {
        player["id"]
        for player in get_room()["players"]
        if player["alive"]
    }

    return [
        bot
        for bot in bots
        if bot["id"] in alive_ids
    ]


def action_is_due(
    key,
    minimum=2,
    maximum=5
):

    if key in completed_actions:

        return False

    if key not in scheduled_actions:

        scheduled_actions[key] = (
            time.monotonic()
            + random.uniform(
                minimum,
                maximum
            )
        )

        return False

    return (
        time.monotonic()
        >= scheduled_actions[key]
    )


def choose_night_target(action):

    targets = action["availableTargets"]

    if not targets:

        return None

    if action["actionType"] == "MAFIA_KILL":

        # Mafia bots use the same selection
        # strategy to avoid unnecessary ties.

        return sorted(
            targets,
            key=lambda target: target["id"]
        )[0]

    return random.choice(targets)


def process_night(game, keep_existing=False):

    round_number = game["round"]

    for bot in get_living_bots():

        state = get_night(bot)

        if state is None:

            continue

        if state["gameId"] != game["gameId"] or state["round"] != round_number:

            continue

        if not state["alive"]:

            continue

        if not state["canAct"]:

            continue

        voting_round = state[
            "mafiaVotingRound"
        ]

        # Each player can have multiple
        # actions during the same night.

        for action in state["actions"]:

            if keep_existing and action["selectedTargetId"] is not None:
                continue

            action_type = action[
                "actionType"
            ]

            key = (
                "NIGHT",
                bot["id"],
                round_number,
                voting_round,
                action_type
            )

            if not action_is_due(
                key,
                minimum=3,
                maximum=10
            ):

                continue

            target = choose_night_target(
                action
            )

            if target is None:

                continue

            status, response = request(

                f"/{code}/game/night/action",

                method="POST",

                token=bot["token"],

                data={

                    "gameId": game["gameId"],

                    "actionType":
                        action_type,

                    "targetId":
                        target["id"],

                    "round":
                        round_number,

                    "mafiaVotingRound":
                        voting_round
                },

                expected=(200, 409)
            )

            completed_actions.add(key)

            if status == 409:

                break

            if status == 200:

                # Do not expose private roles
                # or actions in the terminal.

                state = response


def process_day_results(game):

    round_number = game["round"]

    for bot in get_living_bots():

        state = get_day(bot)

        if (
            state["phase"] != "DAY_RESULTS"
            or state["gameId"] != game["gameId"]
            or state["round"] != round_number
        ):

            return

        if not state["canConfirm"]:

            continue

        key = (
            "DAY_CONFIRM",
            bot["id"],
            round_number
        )

        if not action_is_due(
            key,
            minimum=2,
            maximum=4
        ):

            continue

        status, _ = request(

            f"/{code}/game/day/confirm",

            method="POST",

            token=bot["token"],

            data={
                "gameId": game["gameId"],
                "round": round_number
            },

            expected=(200, 409)
        )

        completed_actions.add(key)

        if status == 200:

            log(
                f'[CONFIRMED] '
                f'{bot["nickname"]} '
                f'confirmed morning results.'
            )


def process_voting(game):

    round_number = game["round"]

    for bot in get_living_bots():

        state = get_day(bot)

        if (
            state["phase"] != "VOTING"
            or state["gameId"] != game["gameId"]
            or state["round"] != round_number
        ):

            return

        if not state["canVote"]:

            continue

        key = (
            "DAY_VOTE",
            bot["id"],
            round_number
        )

        if not action_is_due(
            key,
            minimum=4,
            maximum=12
        ):

            continue

        targets = state["availableTargets"]

        skip = (
            not targets
            or random.random() < 0.2
        )

        target = (
            None
            if skip
            else random.choice(targets)
        )

        status, _ = request(

            f"/{code}/game/day/vote",

            method="POST",

            token=bot["token"],

            data={

                "gameId": game["gameId"],
                "round": round_number,

                "targetId": (
                    None
                    if target is None
                    else target["id"]
                ),

                "skip": skip
            },

            expected=(200, 409)
        )

        completed_actions.add(key)

        if status == 200:

            log(
                f'[VOTED] '
                f'{bot["nickname"]} '
                f'submitted a vote.'
            )


def print_night_results():

    status, result = request(

        f"/{code}/game/night/result",

        token=bots[0]["token"],

        expected=(200, 409)
    )

    if status != 200:

        return

    eliminated = result["eliminatedPlayers"]

    if not eliminated:

        log("Nobody was eliminated.")

    else:

        for player in eliminated:

            log(
                f'Eliminated: '
                f'{player["nickname"]}'
            )

    silenced = result["silencedPlayer"]

    if silenced:

        log(
            f'Silenced: '
            f'{silenced["nickname"]}'
        )


def print_vote_results():

    status, result = request(

        f"/{code}/game/day/vote-result",

        token=bots[0]["token"],

        expected=(200, 409)
    )

    if status != 200:

        return

    log(
        f'Outcome: {result["outcome"]}'
    )

    for candidate in result["candidates"]:

        log(
            f'{candidate["nickname"]}: '
            f'{candidate["votes"]} votes'
        )

    log(
        f'Skip votes: '
        f'{result["skipVotes"]}'
    )

    eliminated = result["eliminatedPlayer"]

    if eliminated:

        log(
            f'Eliminated: '
            f'{eliminated["nickname"]}'
        )

    else:

        log("Nobody was eliminated.")


def print_game_result():

    _, result = request(

        f"/{code}/game/result",

        token=bots[0]["token"]
    )

    log("\n===================================")

    log(
        f'WINNER: {result["winner"]}'
    )

    log(
        f'Rounds played: {result["round"]}'
    )

    log("\nWinning players:")

    for player in result["winners"]:

        log(
            f' - {player["nickname"]}'
        )

    log("===================================\n")

    log("FULL GAME SIMULATION COMPLETED")


def get_session(bot):
    _, snapshot = request(f"/{code}/game/session", token=bot["token"])
    if snapshot["playerId"] != bot["id"]:
        raise RuntimeError("Stored bot session does not match the expected player.")
    return snapshot


def confirm_bot_roles(game_id, snapshots):
    for bot, snapshot in snapshots:
        game = snapshot["game"]
        if not game or game["gameId"] != game_id or game["phase"] != "ROLE_REVEAL":
            return
        if snapshot["privateRole"]["ready"]:
            continue

        status, result = request(
            f"/{code}/game/ready",
            method="POST",
            token=bot["token"],
            data={"gameId": game_id},
            expected=(200, 409)
        )
        if status == 409:
            return
        log(f'[READY] {bot["nickname"]}')
        if result["phase"] != "ROLE_REVEAL":
            return


def process_discussion_skip(game):
    for bot in get_living_bots():
        state = get_day(bot)
        if (state["gameId"], state["round"], state["phase"]) != (
            game["gameId"], game["round"], "DISCUSSION"
        ):
            return
        if not state["canVoteToSkipDiscussion"] or state["votedToSkipDiscussion"]:
            continue

        key = ("DISCUSSION_SKIP", bot["id"])
        if not action_is_due(key, minimum=2, maximum=5):
            continue
        status, result = request(
            f"/{code}/game/day/discussion-skip", method="POST", token=bot["token"],
            data={"gameId": game["gameId"], "round": game["round"], "skip": True},
            expected=(200, 409),
        )
        completed_actions.add(key)
        if status == 409:
            return
        log(f'[SKIP] {bot["nickname"]} voted to skip discussion.')
        if result["phase"] != "DISCUSSION":
            return


def refresh_bots(room, state, store):
    players = room["players"]
    ids = {player["id"] for player in players}
    if any(bot["id"] not in ids for bot in bots):
        bots[:] = [bot for bot in bots if bot["id"] in ids]
        store.save(state)

    pending = state.get("pending")
    if pending and any(player["nickname"].casefold() == pending.casefold() for player in players):
        raise RuntimeError(
            f"Join for {pending} was interrupted before saving its session. "
            "Use a new room. The simulator will not add a duplicate."
        )
    if room["status"] != "WAITING":
        if not bots:
            raise RuntimeError("No saved bot sessions for this game. Start the simulator before the host starts.")
        return
    needed = state["count"] - len(bots)
    if needed > room["settings"]["maxPlayers"] - len(players):
        raise RuntimeError("The room does not have enough free slots for the requested number of bots.")

    used = {player["nickname"].casefold() for player in players}
    for _ in range(needed):
        if pending:
            nickname = pending
        else:
            number = len(bots)
            name = BOT_NAMES[number] if number < len(BOT_NAMES) else f"Bot {number + 1:02d}"
            nickname = name
            suffix = 2
            while nickname.casefold() in used:
                nickname = f"{name} {suffix}"
                suffix += 1
        state["pending"] = nickname
        store.save(state)
        _, result = request(f"/{code}/join", method="POST", data={"nickname": nickname})
        if result["room"]["id"] != state["roomId"]:
            raise RuntimeError("The room changed during join. Stop and check the room code.")
        bots.append({"nickname": nickname, "id": result["playerId"], "token": result["sessionToken"]})
        state["pending"] = None
        store.save(state)
        pending = None
        used.add(nickname.casefold())
        log(f"[JOINED] {nickname}")


def configure_room(room, count, store):
    state = store.load()
    if state and state["roomId"] != room["id"]:
        state = None
    if state is None:
        if room["status"] != "WAITING" or len(room["players"]) != 1:
            raise RuntimeError(
                "No saved bot sessions for this room. Start once in a WAITING room with only the host. "
                "Existing bots cannot be claimed without their session tokens."
            )
        state = {"roomId": room["id"], "count": count if count is not None else 5, "bots": [], "pending": None}

    if count is not None:
        player_ids = {player["id"] for player in room["players"]}
        if count < sum(bot["id"] in player_ids for bot in state["bots"]):
            raise RuntimeError("Requested count is smaller than the number of saved bots still in the room.")
        state["count"] = count

    bots[:] = state["bots"]
    state["bots"] = bots
    refresh_bots(room, state, store)
    store.save(state)
    return state


def run_simulation(state, store, options):
    game_id = None
    previous_phase_key = None
    previous_night_window = None
    resumed_window = None
    was_waiting = False
    connection_failed = False

    while True:
        try:
            room = get_room()
            if room["id"] != state["roomId"]:
                raise RuntimeError("The room was replaced. Stop and check the room code.")
            if connection_failed:
                log("Connection restored.")
                connection_failed = False
            if room["status"] == "WAITING":
                if not was_waiting:
                    refresh_bots(room, state, store)
                    log("Room is WAITING. Start the game or rematch on your phone.")
                    was_waiting = True
                time.sleep(POLL_INTERVAL)
                continue

            was_waiting = False
            snapshot = get_session(bots[0])
            game = snapshot["game"]
            if game is None:
                continue
            phase = game["phase"]
            round_number = game["round"]

            if game["gameId"] != game_id:
                snapshots = [(bot, get_session(bot)) for bot in bots]
                if any(not current["privateRole"] or current["privateRole"]["gameId"] != game["gameId"]
                       for _, current in snapshots):
                    continue
                if phase == "ROLE_REVEAL" and options.confirm_roles:
                    confirm_bot_roles(game["gameId"], snapshots)
                game_id = game["gameId"]
                log(f'New game {game_id}. Loaded private roles for {len(bots)} bots.')
                previous_phase_key = None
                previous_night_window = None
                resumed_window = None
                if phase == "NIGHT":
                    night = get_night(bots[0])
                    if night and night["gameId"] == game_id:
                        resumed_window = (night["round"], night["mafiaVotingRound"])

            phase_key = (round_number, phase)
            if phase_key != previous_phase_key:
                completed_actions.clear()
                scheduled_actions.clear()
                log(f"\nROUND {round_number} - {phase}")
                if phase == "DAY_RESULTS":
                    print_night_results()
                elif phase == "VOTE_RESULTS":
                    print_vote_results()
                elif phase == "GAME_OVER":
                    print_game_result()
                    log("Waiting for the host to reset the room and start a rematch.")
                previous_phase_key = phase_key

            if phase == "NIGHT":
                night = get_night(bots[0])
                if night and night["gameId"] == game_id:
                    window = (night["round"], night["mafiaVotingRound"])
                    if window != previous_night_window:
                        log(f'Night window: {window[1]} (deadline {night["deadline"]})')
                        previous_night_window = window
                    process_night(game, keep_existing=window == resumed_window)
            elif phase == "DAY_RESULTS" and options.confirm_morning:
                process_day_results(game)
            elif phase == "DISCUSSION" and options.skip_discussion:
                process_discussion_skip(game)
            elif phase == "VOTING":
                process_voting(game)
        except (urllib.error.URLError, TimeoutError, ApiError) as error:
            if isinstance(error, ApiError) and error.status in (400, 401, 403, 404):
                raise
            if isinstance(error, ApiError) and error.status < 500 and error.status != 409:
                raise
            if not connection_failed:
                log("Game state temporarily unavailable. Retrying with the same bot sessions.")
                connection_failed = True

        time.sleep(POLL_INTERVAL)


def main():
    global BASE_URL, code

    parser = argparse.ArgumentParser(description="Play MAFIJA on a phone with reusable local bots.")
    parser.add_argument("--room", help="Six-digit room code. Prompts if omitted.")
    parser.add_argument("--bots", type=int, choices=range(3, 20),
                        help="Bot count, defaulting to saved count or five for a new room.")
    parser.add_argument("--skip-discussion", action=argparse.BooleanOptionalAction, default=False)
    parser.add_argument("--confirm-roles", action=argparse.BooleanOptionalAction, default=True)
    parser.add_argument("--confirm-morning", action=argparse.BooleanOptionalAction, default=True)
    parser.add_argument("--base-url", default=BASE_URL, help="Rooms API URL, ending in /api/rooms.")
    parser.add_argument("--state-dir", type=Path, default=DEFAULT_STATE_DIR,
                        help="Private storage directory outside the repository.")
    options = parser.parse_args()
    BASE_URL = options.base_url.rstrip("/")
    try:
        code = options.room or input("Enter room code: ").strip()
        if len(code) != 6 or not code.isascii() or not code.isdigit():
            raise RuntimeError("Room code must have six digits.")

        store = SessionStore(options.state_dir, BASE_URL, code)
        with store.locked():
            room = get_room()
            state = configure_room(room, options.bots, store)
            for bot in bots:
                if get_session(bot)["room"]["id"] != room["id"]:
                    raise RuntimeError("Stored session belongs to a different room.")
            log(f"Room {code}. {len(bots)} bot sessions ready. Press Ctrl+C to stop.")
            run_simulation(state, store, options)
    except KeyboardInterrupt:
        log("\nSimulation stopped manually. Bot sessions were kept locally.")
        return 0
    except (RuntimeError, OSError, ValueError) as error:
        log(f"Simulator stopped: {error}")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
