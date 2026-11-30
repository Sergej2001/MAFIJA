"""Repeatable authenticated audio handoff regression against the standard LAN backend."""
import argparse
from uuid import uuid4

from simulate_full_game import Scenario, Simulation, require


def verify(base_url):
    sim = Simulation(base_url, Scenario(4, "CLASSIC"), 20261127, 45)
    sim.create_room()
    host, guest, outsider, _ = sim.players
    room = f"/rooms/{sim.code}"
    audio = room + "/audio"
    host_device, guest_device = str(uuid4()), str(uuid4())

    readiness = {}

    def run(player, action, expected=200, scope=None, **fields):
        scope = scope or sim.request(audio, player=player)
        if action in ("READY", "UNAVAILABLE"):
            instance = fields["instanceId"]
            if "readinessSequence" not in fields:
                fields["readinessSequence"] = readiness.get(instance, 0) + 1
            readiness[instance] = max(readiness.get(instance, 0), fields["readinessSequence"])
        fields.setdefault("revision", scope["revision"])
        return sim.request(audio, player=player, data={
            "action": action, "contextId": scope["contextId"], "gameId": scope["gameId"], **fields,
        }, expected=expected)

    sim.request(audio, expected=401)
    waiting = sim.request(audio, player=host)
    require(set(waiting) == {"contextId", "gameId", "revision", "activePlayerId", "candidateId",
            "transferring", "members", "proposal", "scene", "narratorLanguage"}, "audio response includes unexpected data")
    require(all(set(member) == {"playerId", "consent", "available"} for member in waiting["members"]),
            "audio members include unexpected data")
    require(waiting["scene"] == {"phase": "WAITING", "round": 0, "votingDeadline": None, "winner": None,
                                 "nightDeadline": None, "eliminated": 0, "revived": 0, "voteOutcome": None, "phaseDeadline": None},
            "lobby audio scene contains unexpected information")
    require(waiting["narratorLanguage"] == "sr", "default narrator language is not Serbian")
    run(guest, "SET_NARRATOR_LANGUAGE", expected=403, narratorLanguage="en", revision=waiting["revision"])
    run(host, "SET_NARRATOR_LANGUAGE", expected=400, narratorLanguage="fr", revision=waiting["revision"])
    run(host, "SET_NARRATOR_LANGUAGE", narratorLanguage="en", revision=waiting["revision"])
    waiting = sim.request(audio, player=guest)
    require(waiting["narratorLanguage"] == "en", "guest did not see the room narrator language")
    for player in (host, guest):
        sim.request(room + "/presence", player=player, expected=204, method="POST")
    run(outsider, "SELECT", expected=403, playerId=guest.id, revision=waiting["revision"])
    run(host, "ACCEPT")
    run(host, "READY", instanceId=host_device)
    run(host, "READY", instanceId=host_device, readinessSequence=3)
    run(host, "UNAVAILABLE", expected=409, instanceId=host_device, readinessSequence=2)
    run(host, "UNAVAILABLE", instanceId=host_device, readinessSequence=4)
    run(host, "READY", expected=409, instanceId=host_device, readinessSequence=3)
    run(host, "READY", instanceId=host_device)
    old = run(host, "ACQUIRE", instanceId=host_device, sequence=0)["grant"]

    def propose():
        current = sim.request(audio, player=host)
        return run(host, "SELECT", playerId=guest.id, revision=current["revision"])["status"]["proposal"]["requestId"]

    request = propose()
    run(outsider, "ACCEPT", expected=409, requestId=request)
    declined = run(guest, "DECLINE", requestId=request)["status"]
    require(declined["activePlayerId"] == host.id and not declined["transferring"], "decline disturbed playback")
    request = propose()
    run(guest, "CANCEL_PROPOSAL", expected=403, requestId=request)
    pending = sim.request(audio, player=host)
    canceled = run(host, "CANCEL_PROPOSAL", scope=pending, requestId=request)["status"]
    require(canceled["proposal"] is None and canceled["activePlayerId"] == host.id
            and canceled["scene"] == pending["scene"], "cancel disrupted active playback")
    run(guest, "ACCEPT", expected=409, scope=pending, requestId=request)
    request = propose()
    run(guest, "READY", instanceId=guest_device)
    pending = sim.request(audio, player=guest)
    accepted = run(guest, "ACCEPT", scope=pending, requestId=request)["status"]
    run(host, "CANCEL_PROPOSAL", expected=409, scope=pending, requestId=request)
    require(accepted["transferring"] and accepted["activePlayerId"] == host.id, "missing old-owner fence")
    run(guest, "ACQUIRE", expected=409, instanceId=guest_device, sequence=0)
    run(host, "RELEASE", instanceId=host_device, epoch=old["epoch"])
    new = run(guest, "ACQUIRE", instanceId=guest_device, sequence=0)["grant"]
    require(new["epoch"] > old["epoch"], "handoff did not issue a new generation")
    started = sim.game_call("/start", data={})
    current = sim.request(audio, player=host)
    require(current["scene"]["phase"] == "ROLE_REVEAL", "start did not change audio scene")
    require(current["scene"]["phaseDeadline"], "role reveal deadline is missing")
    require(current["narratorLanguage"] == "en", "start discarded the room narrator language")
    run(guest, "ACQUIRE", expected=409, scope=waiting, instanceId=guest_device, epoch=new["epoch"], sequence=1)
    run(guest, "RELEASE", scope=waiting, instanceId=guest_device, epoch=new["epoch"])
    sim.game_call("/leave", guest, {"gameId": started["gameId"]}, expected=202)
    sim.request(audio, player=guest, expected=401)
    current = sim.request(audio, player=host)
    require(all(member["playerId"] != guest.id for member in current["members"]), "departed audio member retained")
    sim.log("PASS audio authorization, consent, readiness ordering, decline, cancellation, fenced handoff, game scope and departure")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", default="http://127.0.0.1:18080/api")
    verify(parser.parse_args().base_url)
