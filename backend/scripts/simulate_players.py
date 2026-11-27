import json
import time
import random
import urllib.request
import urllib.error

BASE_URL = "http://localhost:8080/api/rooms"

POLL_INTERVAL = 0.5

MAX_GAME_DURATION = 3600

BOT_NAMES = [
    "Nikola",
    "Ana",
    "Stefan",
    "Milica",
    "Petar"
]

bots = []

completed_actions = set()

scheduled_actions = {}


def log(message):

    print(message, flush=True)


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

        raise RuntimeError(
            f"{method} {path}: "
            f"HTTP {status}: {result}"
        )

    return status, result


def get_room():

    _, room = request(
        f"/{code}"
    )

    return room


def get_game():

    _, game = request(
        f"/{code}/game",
        token=bots[0]["token"]
    )

    return game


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


def process_night(game):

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


def wait_for_game_start():

    log("\nStart the game on your phone.")

    deadline = time.monotonic() + 600

    while time.monotonic() < deadline:

        room = get_room()

        if room["status"] == "IN_PROGRESS":

            return get_game()

        time.sleep(1)

    raise RuntimeError(
        "Timeout waiting for game start."
    )


def confirm_bot_roles(game_id):

    log("\nBots are confirming their roles...")

    for bot in bots:

        status, result = request(

            f"/{code}/game/ready",

            method="POST",

            token=bot["token"],
            data={"gameId": game_id},
            expected=(200, 409)
        )

        if status == 409 or result["phase"] != "ROLE_REVEAL":
            return

        log(
            f'[READY] {bot["nickname"]}'
        )

    log("\nConfirm your role on the phone.")


def run_simulation(game_id):

    previous_phase_key = None

    previous_night_window = None

    deadline = (
        time.monotonic()
        + MAX_GAME_DURATION
    )

    while time.monotonic() < deadline:

        game = get_game()

        if game["gameId"] != game_id:
            log("The room has moved on to a new game. Stopping simulation.")
            return

        phase = game["phase"]

        round_number = game["round"]

        phase_key = (
            round_number,
            phase
        )

        if phase_key != previous_phase_key:

            completed_actions.clear()

            scheduled_actions.clear()

            log("\n===================================")

            log(
                f'ROUND {round_number} - {phase}'
            )

            log("===================================")

            if phase == "NIGHT":

                previous_night_window = None

                log(
                    "All players have "
                    "simultaneous night actions."
                )

            elif phase == "DAY_RESULTS":

                print_night_results()

            elif phase == "DISCUSSION":

                log(
                    "Waiting for discussion "
                    "timer to finish..."
                )

            elif phase == "VOTE_RESULTS":

                print_vote_results()

            previous_phase_key = phase_key

        if phase == "ROLE_REVEAL":

            pass

        elif phase == "NIGHT":

            state = get_night(bots[0])

            if state is not None:

                night_window = (
                    state["round"],
                    state["mafiaVotingRound"]
                )

                if (
                    night_window
                    != previous_night_window
                ):

                    log(
                        f'Night window: '
                        f'{state["mafiaVotingRound"]}'
                    )

                    log(
                        f'Deadline: '
                        f'{state["deadline"]}'
                    )

                    previous_night_window = (
                        night_window
                    )

                process_night(game)

        elif phase == "DAY_RESULTS":

            process_day_results(game)

        elif phase == "DISCUSSION":

            pass

        elif phase == "VOTING":

            process_voting(game)

        elif phase == "VOTE_RESULTS":

            pass

        elif phase == "GAME_OVER":

            print_game_result()

            return

        time.sleep(POLL_INTERVAL)

    raise RuntimeError(
        "Simulation exceeded maximum duration."
    )


log("\n===================================")
log("MAFIJA - PARALLEL NIGHT SIMULATOR")
log("===================================\n")

code = input(
    "Enter room code: "
).strip()

if len(code) != 6 or not code.isdigit():

    raise ValueError(
        "Room code must have six digits."
    )

room = get_room()

if room["status"] != "WAITING":

    raise RuntimeError(
        "Room must be in WAITING status."
    )

if len(room["players"]) != 1:

    raise RuntimeError(
        "Create a new room with one player."
    )

if room["settings"]["maxPlayers"] < 6:

    raise RuntimeError(
        "Room must support at least six players."
    )

log("\nAdding simulated players...\n")

used_names = {
    player["nickname"].casefold()
    for player in room["players"]
}

for name in BOT_NAMES:

    nickname = name

    if nickname.casefold() in used_names:

        nickname = f"{name} Bot"

    _, result = request(

        f"/{code}/join",

        method="POST",

        data={
            "nickname": nickname
        }
    )

    bots.append({

        "nickname": nickname,

        "id": result["playerId"],

        "token": result["sessionToken"]
    })

    used_names.add(nickname.casefold())

    log(
        f'[JOINED] {nickname}'
    )

log("\nAll five simulated players joined.")

try:

    game = wait_for_game_start()

    confirm_bot_roles(game["gameId"])

    run_simulation(game["gameId"])

except KeyboardInterrupt:

    log("\nSimulation stopped manually.")