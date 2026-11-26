import json
import time
import urllib.request
import urllib.error
from collections import Counter

BASE_URL = "http://localhost:8080/api/rooms"


def request(path="", method="GET", data=None, token=None):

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

        with urllib.request.urlopen(req, timeout=10) as response:

            content = response.read()

            return (
                response.status,
                json.loads(content) if content else None
            )

    except urllib.error.HTTPError as error:

        content = error.read()

        return (
            error.code,
            json.loads(content) if content else None
        )


def check(condition, message):

    if not condition:
        raise AssertionError(message)

    print(f"[PASS] {message}")


def success(result):

    status, data = result

    if status not in (200, 201, 204):
        raise RuntimeError(f"HTTP {status}: {data}")

    return data


print("\n=== CREATING ROOM ===\n")

host = success(request(
    method="POST",
    data={
        "nickname": "Marko",
        "maxPlayers": 6,
        "discussionTime": 120,
        "gameMode": "EXTENDED"
    }
))

code = host["room"]["code"]

players = [{
    "nickname": "Marko",
    "id": host["playerId"],
    "token": host["sessionToken"]
}]

for name in ["Nikola", "Ana", "Stefan", "Milica", "Petar"]:

    result = success(request(
        f"/{code}/join",
        method="POST",
        data={"nickname": name}
    ))

    players.append({
        "nickname": name,
        "id": result["playerId"],
        "token": result["sessionToken"]
    })

print(f"Room code: {code}")

check(len(players) == 6, "Six players created")

print("\n=== STARTING GAME ===\n")

success(request(
    f"/{code}/game/start",
    method="POST",
    token=players[0]["token"]
))

for player in players:

    role = success(request(
        f"/{code}/game/my-role",
        token=player["token"]
    ))

    player["role"] = role["role"]
    player["team"] = role["team"]

    print(
        f'{player["nickname"]}: '
        f'{player["role"]}'
    )

expected_roles = Counter({
    "MAFIOSO": 1,
    "SILENCER": 1,
    "DOCTOR": 1,
    "DETECTIVE": 1,
    "CIVILIAN": 2
})

actual_roles = Counter(
    player["role"] for player in players
)

check(
    actual_roles == expected_roles,
    "Correct role distribution"
)

mafia = next(
    p for p in players
    if p["role"] == "MAFIOSO"
)

silencer = next(
    p for p in players
    if p["role"] == "SILENCER"
)

doctor = next(
    p for p in players
    if p["role"] == "DOCTOR"
)

detective = next(
    p for p in players
    if p["role"] == "DETECTIVE"
)

civilians = [
    p for p in players
    if p["role"] == "CIVILIAN"
]

print("\n=== CONFIRMING ROLES ===\n")

for player in players:

    game = success(request(
        f"/{code}/game/ready",
        method="POST",
        token=player["token"]
    ))

check(
    game["phase"] == "NIGHT",
    "Game entered night phase"
)


def get_night(player):

    return success(request(
        f"/{code}/game/night",
        token=player["token"]
    ))


def action(player, action_type, target):

    state = get_night(player)

    check(
        state["canAct"],
        f'{player["nickname"]} can perform action'
    )

    result = success(request(
        f"/{code}/game/night/action",
        method="POST",
        token=player["token"],
        data={
            "actionType": action_type,
            "targetId": target["id"],
            "round": state["round"],
            "mafiaVotingRound": state["mafiaVotingRound"]
        }
    ))

    print(
        f'{player["nickname"]}: '
        f'{action_type} -> {target["nickname"]}'
    )

    return result


print("\n=== AUTHORIZATION ===\n")

status, _ = request(
    f"/{code}/game/night"
)

check(
    status == 401,
    "Missing token rejected"
)

state = get_night(civilians[0])

check(
    not state["canAct"],
    "Civilian cannot perform night action"
)

check(
    state["availableTargets"] == [],
    "Civilian cannot see private targets"
)

status, _ = request(
    f"/{code}/game/night/action",
    method="POST",
    token=civilians[0]["token"],
    data={
        "actionType": "MAFIA_KILL",
        "targetId": civilians[1]["id"],
        "round": 1,
        "mafiaVotingRound": 1
    }
)

check(
    status == 403,
    "Unauthorized mafia vote rejected"
)

print("\n=== MAFIA VOTING ===\n")

action(
    mafia,
    "MAFIA_KILL",
    civilians[0]
)

action(
    silencer,
    "MAFIA_KILL",
    civilians[1]
)

state = get_night(mafia)

check(
    state["mafiaVotingRound"] == 2,
    "Tie triggered second voting round"
)

check(
    len(state["availableTargets"]) == 2,
    "Only tied candidates available"
)

action(
    mafia,
    "MAFIA_KILL",
    civilians[0]
)

action(
    silencer,
    "MAFIA_KILL",
    civilians[0]
)

print("\n=== SILENCER ACTION ===\n")

action(
    silencer,
    "SILENCE",
    civilians[1]
)

print("\n=== DOCTOR ACTION ===\n")

action(
    doctor,
    "HEAL",
    civilians[0]
)

print("\n=== DETECTIVE ACTION ===\n")

action(
    detective,
    "INVESTIGATE",
    mafia
)

print("\n=== WAITING FOR NIGHT RESULTS ===\n")

game = None
end_time = time.monotonic() + 10

while time.monotonic() < end_time:

    game = success(request(
        f"/{code}/game",
        token=mafia["token"]
    ))

    if game["phase"] == "DAY_RESULTS":
        break

    time.sleep(0.5)

check(
    game is not None
    and game["phase"] == "DAY_RESULTS",
    "Automatic transition to day results"
)

result = success(request(
    f"/{code}/game/night/result",
    token=civilians[0]["token"]
))

check(
    result["eliminatedPlayers"] == [],
    "Doctor successfully saved mafia target"
)

check(
    result["silencedPlayer"]["id"]
    == civilians[1]["id"],
    "Silencer successfully silenced player"
)

investigation = success(request(
    f"/{code}/game/night/investigation",
    token=detective["token"]
))

check(
    investigation["mafia"] is True,
    "Detective correctly identified mafia"
)

check(
    investigation["targetId"] == mafia["id"],
    "Correct investigation target"
)

status, _ = request(
    f"/{code}/game/night/investigation",
    token=civilians[0]["token"]
)

check(
    status == 403,
    "Investigation hidden from civilian"
)

print("\n================================")
print("ALL NIGHT API TESTS PASSED")
print("================================\n")