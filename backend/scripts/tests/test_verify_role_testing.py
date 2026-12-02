import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from verify_role_testing import verify_final_dossier_fields, verify_informant_report, verify_saved_pair


class VerifierTest(unittest.TestCase):
    def test_rejects_wrong_informant_target_and_role(self):
        correct = {"targetId": "target", "targetNickname": "Doctor", "role": "DOCTOR", "round": 1}
        verify_informant_report([correct], "target", "Doctor", "DOCTOR")
        for field, wrong in [("targetId", "other"), ("role", "CIVILIAN")]:
            with self.subTest(field=field), self.assertRaises(AssertionError):
                verify_informant_report([dict(correct, **{field: wrong})], "target", "Doctor", "DOCTOR")

    def test_rejects_wrong_saved_pair(self):
        verify_saved_pair(["ana", "boris"], ["ana", "boris"])
        with self.assertRaises(AssertionError):
            verify_saved_pair(["ana", "cvetko"], ["ana", "boris"])

    def test_final_dossier_requires_team_and_status_and_rejects_private_fields(self):
        public = {
            "id": "player", "nickname": "Tester", "initialRole": "EXECUTIONER",
            "finalRole": "JESTER", "finalTeam": "NEUTRAL", "finalStatus": "ELIMINATED",
        }
        verify_final_dossier_fields([public])
        for field in ("finalTeam", "finalStatus"):
            with self.subTest(field=field), self.assertRaises(AssertionError):
                verify_final_dossier_fields([{key: value for key, value in public.items() if key != field}])
        with self.assertRaises(AssertionError):
            verify_final_dossier_fields([dict(public, executionerTargetId="secret-target")])
