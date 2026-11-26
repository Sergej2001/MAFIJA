import json
import time
import urllib.request
import urllib.error
import random

BASE_URL = "http://localhost:8080/api/rooms"

BOT_NAMES = [
    "Nikola",
    "Ana",
    "Stefan",
    "Milica",
    "Petar"
]


def request(
    path,
    method="GET",
    data=None,
    token=None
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

            content = response.read()

            return (
                response.status,
                json.loads(content)
                if content else None
            )

    except urllib.error.HTTPError as error:

        content = error.read()

        try:
            result = json.loads(content)
        except (ValueError, TypeError):
            result = None

        return error.code, result


def success(result):

    status, data = result

    if status not in (200, 201, 204):
        raise RuntimeError(
            f"HTTP {status}: {data}"
        )

    return data


def get_game(bot):

    return success(request(
        f"/{code}/game",
        token=bot["token"]
    ))


def get_night(bot):

    return success(request(
        f"/{code}/game/night",
        token=bot["token"]
    ))


def choose_target(state):

    targets = state["availableTargets"]

    if not targets:
        return None

    if state["actionType"] == "MAFIA_KILL":

        vote_counts = state["mafiaVoteCounts"]

        if vote_counts:

            return max(
                targets,
                key=lambda target:
                    vote_counts.get(
                        target["id"],
                        0
                    )
            )

    return random.choice(targets)


print("\n==============================")
print("MAFIJA - PLAYER SIMULATOR")
print("==============================\n")

code = input(
    "Unesi kod sobe sa telefona: "
).strip()

if len(code) != 6 or not code.isdigit():

    raise ValueError(
        "Kod mora imati šest cifara."
    )

room = success(request(
    f"/{code}"
))

if room["status"] != "WAITING":

    raise RuntimeError(
        "Soba mora biti u fazi čekanja."
    )

if len(room["players"]) != 1:

    raise RuntimeError(
        "Kreiraj novu sobu sa jednim igračem."
    )

if room["settings"]["maxPlayers"] < 6:

    raise RuntimeError(
        "Soba mora imati najmanje šest mesta."
    )


print("\nDodavanje simuliranih igrača...\n")

bots = []

for name in BOT_NAMES:

    result = success(request(
        f"/{code}/join",
        method="POST",
        data={
            "nickname": name
        }
    ))

    bots.append({
        "nickname": name,
        "id": result["playerId"],
        "token": result["sessionToken"],
        "role": None
    })

    print(f"[JOINED] {name}")


print("\nSvih pet igrača je u sobi.")
print("Pokreni partiju na telefonu.\n")

while True:

    room = success(request(
        f"/{code}"
    ))

    if room["status"] == "IN_PROGRESS":
        break

    time.sleep(1)


print("\nPartija je pokrenuta.")

print("\nSimulirani igrači potvrđuju uloge...\n")

for bot in bots:

    role = success(request(
        f"/{code}/game/my-role",
        token=bot["token"]
    ))

    bot["role"] = role["role"]

    success(request(
        f"/{code}/game/ready",
        method="POST",
        token=bot["token"]
    ))

    print(
        f'[READY] {bot["nickname"]}'
    )


print("\nPotvrdi svoju ulogu na telefonu.\n")

while True:

    game = get_game(bots[0])

    if game["phase"] != "ROLE_REVEAL":
        break

    time.sleep(1)


print("\n==============================")
print("POČETAK NOĆI")
print("==============================\n")

completed_actions = set()

scheduled_actions = {}

simulation_deadline = time.monotonic() + 600

while True:

    game = get_game(bots[0])

    if game["phase"] != "NIGHT":

        print(
            f'\nNova faza: {game["phase"]}'
        )

        break

    if time.monotonic() >= simulation_deadline:

        raise RuntimeError(
            "Simulacija je prekinuta nakon 10 minuta."
        )

    for bot in bots:

        state = get_night(bot)

        if not state["alive"]:
            continue

        if not state["canAct"]:
            continue

        action_type = state["actionType"]

        if not action_type:
            continue

        action_key = (
            bot["id"],
            state["round"],
            action_type,
            state["mafiaVotingRound"],
            state["deadline"]
        )

        if action_key in completed_actions:
            continue

        if action_key not in scheduled_actions:

            scheduled_actions[action_key] = (
                time.monotonic()
                + random.uniform(3, 6)
            )

            continue

        if time.monotonic() < scheduled_actions[action_key]:
            continue

        target = choose_target(state)

        if target is None:
            continue

        status, response = request(
            f"/{code}/game/night/action",
            method="POST",
            token=bot["token"],
            data={
                "actionType": action_type,
                "targetId": target["id"],
                "round": state["round"],
                "mafiaVotingRound":
                    state["mafiaVotingRound"]
            }
        )

        if status == 200:

            completed_actions.add(
                action_key
            )

            print(
                f'[ACTION] {bot["nickname"]}: '
                f'{action_type} -> '
                f'{target["nickname"]}'
            )

        elif status == 409:

            completed_actions.add(
                action_key
            )

            print(
                "[SKIPPED] Akcija više nije dostupna."
            )

        else:

            raise RuntimeError(
                f"HTTP {status}: {response}"
            )

    time.sleep(0.5)


if game["phase"] == "DAY_RESULTS":

    result = success(request(
        f"/{code}/game/night/result",
        token=bots[0]["token"]
    ))

    print("\n==============================")
    print("JUTARNJI REZULTATI")
    print("==============================\n")

    eliminated = result["eliminatedPlayers"]

    if not eliminated:

        print("Niko nije eliminisan.")

    else:

        for player in eliminated:

            print(
                f'Eliminisan: {player["nickname"]}'
            )

    silenced = result["silencedPlayer"]

    if silenced:

        print(
            f'Ućutkan: {silenced["nickname"]}'
        )

    else:

        print("Niko nije ućutkan.")


print("\n==============================")
print("SIMULACIJA ZAVRŠENA")
print("==============================\n")