import json
import time
import urllib.request
import urllib.error

BASE_URL = "http://localhost:8080/api/rooms"

POLL_INTERVAL = 0.5

PLAYER_NAMES = [
    "Marko",
    "Nikola",
    "Ana",
    "Stefan",
    "Milica",
    "Petar"
]


def request(
    path="",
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

    body = None

    if data is not None:
        body = json.dumps(data).encode("utf-8")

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

    result = (
        json.loads(content)
        if content else None
    )

    if status not in expected:

        raise AssertionError(
            f"{method} {path}: "
            f"Expected {expected}, "
            f"received {status}: {result}"
        )

    return result


def passed(message):

    print(f"[PASS] {message}", flush=True)


def get_room():

    return request(f"/{code}")


def get_game():

    return request(
        f"/{code}/game",
        token=players[0]["token"]
    )


def get_day(player):

    return request(
        f"/{code}/game/day",
        token=player["token"]
    )


def get_role(player):

    return request(
        f"/{code}/game/my-role",
        token=player["token"]
    )


def alive_players():

    alive_ids = {
        player["id"]
        for player in get_room()["players"]
        if player["alive"]
    }

    return [
        player
        for player in players
        if player["id"] in alive_ids
    ]


def wait_for_phase(
    expected_phase,
    expected_round,
    timeout=180
):

    deadline = time.monotonic() + timeout

    while time.monotonic() < deadline:

        game = get_game()

        if (
            game["phase"] == expected_phase
            and game["round"] == expected_round
        ):

            passed(
                f"Phase {expected_phase}, "
                f"round {expected_round}"
            )

            return game

        time.sleep(POLL_INTERVAL)

    raise AssertionError(
        f"Timeout waiting for "
        f"{expected_phase}, "
        f"round {expected_round}. "
        f"Current game: {get_game()}"
    )


def play_night(round_number):

    print(
        f"\n--- NIGHT {round_number} ---",
        flush=True
    )

    wait_for_phase(
        "NIGHT",
        round_number
    )

    living = alive_players()

    roles = {
        player["id"]: get_role(player)["role"]
        for player in living
    }

    town_players = [
        player
        for player in living
        if roles[player["id"]]
        not in ("MAFIOSO", "SILENCER")
    ]

    assert town_players

    # Mafia and doctor use the same target.
    # This prevents random night eliminations.
    protected_target = town_players[0]

    completed = set()

    deadline = time.monotonic() + 240

    while time.monotonic() < deadline:

        game = get_game()

        if game["phase"] == "DAY_RESULTS":

            passed("Night completed")

            result = request(
                f"/{code}/game/night/result",
                token=players[0]["token"]
            )

            assert result["round"] == round_number

            assert result["eliminatedPlayers"] == [], (
                "Doctor should have prevented "
                "the mafia elimination"
            )

            passed(
                "Doctor successfully protected "
                "the mafia target"
            )

            return result

        assert game["phase"] == "NIGHT", game

        for player in living:

            if get_game()["phase"] != "NIGHT":
                break

            state = request(
                f"/{code}/game/night",
                token=player["token"],
                expected=(200, 409)
            )

            if (
                not state
                or not state.get("canAct")
            ):
                continue

            action_type = state["actionType"]

            action_key = (
                player["id"],
                state["round"],
                action_type,
                state["mafiaVotingRound"],
                state["deadline"]
            )

            if action_key in completed:
                continue

            targets = state["availableTargets"]

            if not targets:
                continue

            if action_type in (
                "MAFIA_KILL",
                "HEAL",
                "SILENCE"
            ):

                target = next(
                    (
                        target
                        for target in targets
                        if target["id"]
                        == protected_target["id"]
                    ),
                    None
                )

                assert target is not None, (
                    f"Expected target unavailable "
                    f"for {action_type}"
                )

            elif action_type == "INVESTIGATE":

                target = next(
                    (
                        target
                        for target in targets
                        if roles.get(target["id"])
                        in ("MAFIOSO", "SILENCER")
                    ),
                    targets[0]
                )

            else:

                target = targets[0]

            response = request(
                f"/{code}/game/night/action",
                method="POST",
                token=player["token"],
                data={
                    "actionType": action_type,
                    "targetId": target["id"],
                    "round": round_number,
                    "mafiaVotingRound":
                        state["mafiaVotingRound"]
                },
                expected=(200, 409)
            )

            if (
                isinstance(response, dict)
                and "canAct" in response
            ):

                completed.add(action_key)

                passed(
                    f"{player['nickname']}: "
                    f"{action_type} -> "
                    f"{target['nickname']}"
                )

        time.sleep(POLL_INTERVAL)

    raise AssertionError("Night timeout")


def confirm_morning(round_number):

    print(
        f"\n--- MORNING {round_number} ---",
        flush=True
    )

    living = alive_players()

    first_player = living[0]

    initial = get_day(first_player)

    assert initial["phase"] == "DAY_RESULTS"

    assert initial["canConfirm"]

    assert initial[
        "requiredConfirmationCount"
    ] == len(living)

    request(
        f"/{code}/game/day/confirm",
        method="POST",
        token=first_player["token"],
        data={
            "round": round_number + 1
        },
        expected=(409,)
    )

    passed("Wrong round confirmation rejected")

    for index, player in enumerate(living):

        response = request(
            f"/{code}/game/day/confirm",
            method="POST",
            token=player["token"],
            data={
                "round": round_number
            }
        )

        passed(
            f"{player['nickname']} confirmed "
            f"morning results"
        )

        if index < len(living) - 1:

            assert (
                response["phase"]
                == "DAY_RESULTS"
            )

            assert (
                response["confirmedPlayerCount"]
                == index + 1
            )

    wait_for_phase(
        "DISCUSSION",
        round_number
    )

    passed(
        "Discussion started only after "
        "all living players confirmed"
    )


def play_day(round_number, target):

    confirm_morning(round_number)

    print(
        f"\n--- DISCUSSION {round_number} ---",
        flush=True
    )

    living = alive_players()

    voter = next(
        player
        for player in living
        if player["id"] != target["id"]
    )

    request(
        f"/{code}/game/day/vote",
        method="POST",
        token=voter["token"],
        data={
            "round": round_number,
            "targetId": target["id"],
            "skip": False
        },
        expected=(409,)
    )

    passed("Voting during discussion rejected")

    print(
        "Waiting for discussion timer...",
        flush=True
    )

    wait_for_phase(
        "VOTING",
        round_number,
        timeout=180
    )

    print(
        f"\n--- VOTING {round_number} ---",
        flush=True
    )

    request(
        f"/{code}/game/day/vote-result",
        token=voter["token"],
        expected=(409,)
    )

    passed("Voting results hidden")

    request(
        f"/{code}/game/day/vote",
        method="POST",
        token=voter["token"],
        data={
            "round": round_number,
            "targetId": voter["id"],
            "skip": False
        },
        expected=(400,)
    )

    passed("Self-voting rejected")

    request(
        f"/{code}/game/day/vote",
        method="POST",
        token=voter["token"],
        data={
            "round": round_number,
            "targetId": target["id"],
            "skip": True
        },
        expected=(400,)
    )

    passed("Invalid skip request rejected")

    dead_players = [
        player
        for player in players
        if player not in living
    ]

    for player in dead_players:

        state = get_day(player)

        assert not state["alive"]

        assert not state["canVote"]

        request(
            f"/{code}/game/day/vote",
            method="POST",
            token=player["token"],
            data={
                "round": round_number,
                "targetId": target["id"],
                "skip": False
            },
            expected=(403,)
        )

        passed(
            f"Dead player "
            f"{player['nickname']} cannot vote"
        )

    first_vote = request(
        f"/{code}/game/day/vote",
        method="POST",
        token=voter["token"],
        data={
            "round": round_number,
            "targetId": target["id"],
            "skip": False
        }
    )

    assert first_vote["voted"]

    assert (
        first_vote["selectedTargetId"]
        == target["id"]
    )

    assert first_vote["votedPlayerCount"] == 1

    passed("First vote accepted")

    request(
        f"/{code}/game/day/vote",
        method="POST",
        token=voter["token"],
        data={
            "round": round_number,
            "targetId": target["id"],
            "skip": False
        },
        expected=(409,)
    )

    passed("Duplicate vote rejected")

    other_voters = [
        player
        for player in living
        if player["id"] != voter["id"]
    ]

    for player in other_voters:

        state = get_day(player)

        assert state["canVote"]

        assert not state["voted"]

        assert state["selectedTargetId"] is None

        assert all(
            candidate["id"] != player["id"]
            for candidate
            in state["availableTargets"]
        )

        assert "voteCounts" not in state

        skip = player["id"] == target["id"]

        request(
            f"/{code}/game/day/vote",
            method="POST",
            token=player["token"],
            data={
                "round": round_number,
                "targetId": (
                    None if skip
                    else target["id"]
                ),
                "skip": skip
            }
        )

        passed(
            f"{player['nickname']}: "
            f"{'SKIP' if skip else target['nickname']}"
        )

    wait_for_phase(
        "VOTE_RESULTS",
        round_number,
        timeout=5
    )

    result = request(
        f"/{code}/game/day/vote-result",
        token=players[0]["token"]
    )

    assert result["outcome"] == "ELIMINATED"

    assert (
        result["eliminatedPlayer"]["id"]
        == target["id"]
    )

    assert result["skipVotes"] == 1

    assert (
        result["submittedVotes"]
        == len(living)
    )

    assert (
        result["totalVoters"]
        == len(living)
    )

    assert target["id"] not in {
        player["id"]
        for player in alive_players()
    }

    passed("Final voting results are correct")

    passed(
        f"{target['nickname']} was eliminated"
    )


print("\n===================================")
print("MAFIJA - FULL GAME INTEGRATION TEST")
print("===================================\n")

players = []

created = request(
    method="POST",
    data={
        "nickname": PLAYER_NAMES[0],
        "maxPlayers": 6,
        "discussionTime": 120,
        "gameMode": "EXTENDED"
    },
    expected=(201,)
)

code = created["room"]["code"]

players.append({
    "id": created["playerId"],
    "token": created["sessionToken"],
    "nickname": PLAYER_NAMES[0]
})

passed(f"Room created: {code}")

for name in PLAYER_NAMES[1:]:

    joined = request(
        f"/{code}/join",
        method="POST",
        data={
            "nickname": name
        }
    )

    players.append({
        "id": joined["playerId"],
        "token": joined["sessionToken"],
        "nickname": name
    })

    passed(f"{name} joined the room")


request(
    f"/{code}/game/day",
    expected=(401,)
)

passed("Missing session token rejected")

request(
    f"/{code}/game/day",
    token="invalid-token",
    expected=(401,)
)

passed("Invalid session token rejected")


request(
    f"/{code}/game/start",
    method="POST",
    token=players[0]["token"]
)

passed("Game started")

roles = {}

for player in players:

    role = get_role(player)

    roles[player["id"]] = role["role"]

    print(
        f"{player['nickname']}: "
        f"{role['role']}"
    )

mafia = next(
    player
    for player in players
    if roles[player["id"]] == "MAFIOSO"
)

silencer = next(
    player
    for player in players
    if roles[player["id"]] == "SILENCER"
)

assert get_role(silencer)["partnerId"] == mafia["id"]

passed("Silencer partner assigned correctly")

for player in players:

    request(
        f"/{code}/game/ready",
        method="POST",
        token=player["token"]
    )

passed("All players confirmed their roles")

request(
    f"/{code}/game/result",
    token=players[0]["token"],
    expected=(409,)
)

passed("Game result unavailable before game ends")


# ROUND 1

play_night(1)

play_day(
    round_number=1,
    target=mafia
)

assert get_role(silencer)["role"] == "MAFIOSO"

passed(
    "Silencer converted to Mafioso "
    "after partner elimination"
)

wait_for_phase(
    "NIGHT",
    2,
    timeout=20
)

passed("Second round started automatically")


# ROUND 2

play_night(2)

play_day(
    round_number=2,
    target=silencer
)

wait_for_phase(
    "GAME_OVER",
    2,
    timeout=20
)

result = request(
    f"/{code}/game/result",
    token=players[0]["token"]
)

assert result["winner"] == "TOWN"

assert result["round"] == 2

expected_winners = {
    player["id"]
    for player in players
    if roles[player["id"]]
    not in ("MAFIOSO", "SILENCER")
}

actual_winners = {
    player["id"]
    for player in result["winners"]
}

assert actual_winners == expected_winners

passed("Town victory detected correctly")

passed("Winning players returned correctly")

request(
    f"/{code}/game/day/vote",
    method="POST",
    token=players[0]["token"],
    data={
        "round": 2,
        "targetId": None,
        "skip": True
    },
    expected=(409,)
)

passed("Voting after game over rejected")

print("\n===================================")
print("ALL FULL GAME API TESTS PASSED")
print("===================================\n")