import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from verify_role_testing import verify_informant_report, verify_saved_pair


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
