import json
from pathlib import Path
import sys
import unittest
from unittest.mock import Mock, patch

SCRIPTS = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SCRIPTS))

import simulate_role_testing as simulator


def load(name):
    path = SCRIPTS / "manual_test_scenarios" / f"{name}.json"
    return simulator.validate_plan(json.loads(path.read_text(encoding="utf-8")))


class CustomFixtureTest(unittest.TestCase):
    def test_presets_match_controlled_rosters(self):
        for name, mafia, host, night in (
            ("custom-detective-short", 1, "DETECTIVE", 15),
            ("custom-mafia-long", 1, "MAFIOSO", 60),
            ("custom-two-runoffs", 2, "MAFIOSO", 60),
            ("custom-rematch", 1, "MAFIOSO", 15),
            ("narration-town-win", 1, "CIVILIAN", 15),
        ):
            with self.subTest(name=name):
                plan = load(name)
                rules = simulator.scenario_room_settings(plan)["customRules"]
                self.assertEqual((mafia, night, host), (rules["mafiaCount"], rules["nightSeconds"], plan["human"]["role"]))
                if host == "DETECTIVE":
                    self.assertEqual("REQUIRED", rules["roleStatuses"]["DETECTIVE"])

    def test_audio_handoff_fixtures_keep_two_phone_sessions_and_control_elimination(self):
        for name, target in (("audio-handoff-phases", "Civil A"), ("audio-handoff-eliminated", "Observer")):
            with self.subTest(name=name):
                plan = load(name)
                settings = simulator.scenario_room_settings(plan)
                self.assertEqual(["Observer"], plan["manualPlayers"])
                self.assertEqual(6, len(plan["bots"]) + 1)
                self.assertEqual("REQUIRED", settings["customRules"]["roleStatuses"]["DETECTIVE"])
                self.assertEqual((60, 120, 45), (settings["customRules"]["nightSeconds"],
                                                  settings["discussionTime"], settings["customRules"]["votingSeconds"]))
                self.assertEqual([target], plan["firstNight"]["Mafia"]["MAFIA_KILL"])
                self.assertFalse(plan["autoDiscussionSkip"])

    def test_long_audio_fixture_uses_round_specific_day_ballots(self):
        plan = load("audio-regression-long")
        bot = {"nickname": "Civil B", "token": "fixture"}
        for round_number, target in ((1, None), (2, None), (3, "mafia")):
            game = {"phase": "VOTING", "gameId": "game", "round": round_number}
            state = {**game, "canVote": True, "voted": False, "allowEliminationSkip": True,
                     "availableTargets": [{"id": "mafia", "nickname": "Mafia"}]}
            with patch.object(simulator.api, "get_day", return_value=state), patch.object(
                simulator.api, "request", return_value=(200, {})
            ) as request, patch.object(simulator.api, "code", "123456", create=True):
                simulator.play_day(game, [bot], plan)
                self.assertEqual(target, request.call_args.kwargs["data"]["targetId"])
        invalid = {**plan, "laterDayVotes": {"2": {"Civil B": "unknown"}}}
        with self.assertRaisesRegex(ValueError, "Later-day votes"):
            simulator.validate_plan(invalid)

    def test_mismatched_preset_stops_before_join(self):
        plan = load("custom-detective-short")
        settings = simulator.scenario_room_settings(plan)
        settings["maxPlayers"] = 6
        settings["customRules"]["nightSeconds"] = 30
        room = {"id": "room", "status": "WAITING", "settings": settings,
                "players": [{"id": "host", "host": True, "nickname": "Tester"}]}
        with patch.object(simulator.api, "request") as request:
            with self.assertRaisesRegex(RuntimeError, "before joining bots"):
                simulator.prepare_room(room, plan, Mock(load=Mock(return_value=None)))
            request.assert_not_called()

    def test_runoff_replays_same_bot_choice_only_in_first_night(self):
        plan = load("custom-two-runoffs")
        action = {"actionType": "MAFIA_KILL",
                  "availableTargets": [{"nickname": "Civil A", "id": "a"}, {"nickname": "Civil B", "id": "b"}]}
        for voting_round in (1, 2, 3):
            self.assertEqual(["b"], simulator.night_targets(action, "Mafia B", plan, 1, voting_round))
        action["availableTargets"] = action["availableTargets"][:1]
        self.assertEqual([], simulator.night_targets(action, "Mafia B", plan, 1, 2))
        self.assertEqual(["a"], simulator.night_targets(action, "Mafia B", plan, 2, 2))

    def test_unavailable_scripted_target_never_sends_forbidden_skip(self):
        plan = load("custom-mafia-long")
        bot = {"nickname": "Civil B", "token": "fixture"}
        game = {"phase": "VOTING", "gameId": "game", "round": 1}
        state = {**game, "canVote": True, "voted": False, "availableTargets": [], "allowEliminationSkip": False}
        with patch.object(simulator.api, "get_day", return_value=state), patch.object(
            simulator.api, "request", return_value=(200, {})
        ) as request, patch.object(simulator.api, "code", "123456", create=True):
            simulator.play_day(game, [bot], plan)
            request.assert_not_called()
            state["allowEliminationSkip"] = True
            simulator.play_day(game, [bot], plan)
            self.assertTrue(request.call_args.kwargs["data"]["skip"])
