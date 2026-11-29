import json
from pathlib import Path
import sys
import unittest
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import simulate_role_testing as simulator


class DepartureRoleTestingTest(unittest.TestCase):
    def test_all_manual_presets_validate_with_two_phone_players(self):
        presets = sorted((Path(simulator.__file__).parent / "manual_test_scenarios").glob("departure-*.json"))
        self.assertEqual(len(presets), 6)
        for path in presets:
            with self.subTest(path=path.stem):
                plan = simulator.validate_plan(json.loads(path.read_text(encoding="utf8")))
                self.assertEqual(plan["manualPlayers"], ["Observer"])
                self.assertEqual(plan["human"]["nickname"], "Tester")

    def test_rebind_uses_saved_bots_and_new_phone_identity_after_host_transfer(self):
        path = Path(simulator.__file__).parent / "manual_test_scenarios" / "departure-civil.json"
        plan = simulator.validate_plan(json.loads(path.read_text(encoding="utf8")))
        bots = [{"id": f"bot-{i}", "nickname": bot["nickname"]}
                for i, bot in enumerate(plan["bots"]) if bot["nickname"] != "Observer"]
        state = {"roomId": "room", "plan": plan, "bots": bots}
        room = {"id": "room", "status": "WAITING", "settings": {"maxPlayers": 10}, "players": [
            {"id": "new-tester", "nickname": "Tester", "host": False},
            {"id": "observer", "nickname": "Observer", "host": True},
            *[{**bot, "host": False} for bot in bots],
        ]}
        store = Mock()
        store.load.return_value = state
        with patch.object(simulator.api, "get_session", return_value={"room": room}), \
                patch.object(simulator.api, "request") as request:
            _, fixture = simulator.prepare_room(room, plan, store)
        request.assert_not_called()
        self.assertEqual(fixture["hostId"], "observer")
        self.assertEqual(fixture["roles"]["new-tester"], "CIVILIAN")
        self.assertEqual(fixture["roles"]["observer"], "DETECTIVE")
