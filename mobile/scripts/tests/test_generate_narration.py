import argparse
from collections import Counter
from email.message import Message
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from generate_narration import MODEL, SETTINGS, NarrationError, read_catalog, run


class NarrationTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.args = argparse.Namespace(
            catalog=Path(__file__).resolve().parents[1] / "narration_pilot_catalog.json",
            output_dir=Path(temp.name), event="pilot", language=None, category=None,
            variant=None, retry_unfinished=False, generate=True, max_credits=98,
        )
        env = patch.dict("os.environ", {"ELEVENLABS_API_KEY": "mock-key"})
        env.start()
        self.addCleanup(env.stop)

    def mock_api(self, *, balance=98, model=MODEL, fail=False):
        headers = Message()
        headers["Content-Type"] = "audio/mpeg"
        calls = []

        def request(key, path, payload=None):
            calls.append((path, payload))
            if path == "/v1/models":
                return None, json.dumps([{"model_id": model, "can_do_text_to_speech": True,
                                          "languages": [{"language_id": x} for x in ("sr", "en")]}])
            if path == "/v1/user/subscription":
                return None, json.dumps({"character_limit": 100, "character_count": 100 - balance})
            if fail:
                raise NarrationError("HTTP 429")
            return headers, b"ID3 mock"
        return calls, patch("generate_narration.api_call", side_effect=request)

    def test_dry_run_and_budget_make_no_api_calls(self):
        self.args.generate = False
        with patch("generate_narration.api_call") as api:
            run(self.args)
            self.args.max_credits = 97
            with self.assertRaisesRegex(NarrationError, "budžet"):
                run(self.args)
            api.assert_not_called()
        self.assertEqual([], list(self.args.output_dir.iterdir()))

    def test_single_language_then_resume_and_skip_completed(self):
        self.args.language = "sr"
        self.args.category = "pilot"
        calls, api = self.mock_api()
        with api:
            run(self.args)
            self.args.language = None
            run(self.args)
            run(self.args)
        paid = [payload for _, payload in calls if payload is not None]
        self.assertEqual(["sr", "en"], [payload["language_code"] for payload in paid])
        self.assertTrue(all(p["model_id"] == MODEL and p["voice_settings"] == SETTINGS for p in paid))
        status = json.loads((self.args.output_dir / "generation-status.json").read_text())
        self.assertEqual(["generated", "generated"], [entry["status"] for entry in status.values()])

    def test_missing_model_and_insufficient_balance_never_post(self):
        for options, message in [({"model": "other"}, "pristup"), ({"balance": 97}, "Nedovoljno")]:
            calls, api = self.mock_api(**options)
            with api, self.assertRaisesRegex(NarrationError, message):
                run(self.args)
            self.assertTrue(all(payload is None for _, payload in calls))

    def test_failure_stops_batch_and_requires_explicit_retry(self):
        calls, api = self.mock_api(fail=True)
        with api:
            with self.assertRaisesRegex(NarrationError, "HTTP 429"):
                run(self.args)
            with self.assertRaisesRegex(NarrationError, "Nedovršen"):
                run(self.args)
        self.assertEqual(1, len([payload for _, payload in calls if payload]))
        self.assertFalse((self.args.output_dir / "pilot-en.mp3").exists())
        self.args.retry_unfinished = True
        _, api = self.mock_api()
        with api:
            run(self.args)
        self.assertTrue((self.args.output_dir / "pilot-en.mp3").is_file())

    def test_production_catalog_is_complete_and_dry_run_excludes_pilot(self):
        self.args.catalog = self.args.catalog.with_name("narration_catalog.json")
        self.args.event = None
        self.args.generate = False
        self.args.max_credits = 6170
        jobs = list(read_catalog(self.args.catalog))
        self.assertEqual(Counter(sr=80, en=80), Counter(language for _, language, _ in jobs))
        self.assertEqual(80, len({event["id"] for event, _, _ in jobs}))
        self.assertEqual(160, len({take["filename"] for _, _, take in jobs}))
        self.assertTrue(all(event["category"] != "pilot" for event, _, _ in jobs))
        for event, language, take in jobs:
            self.assertEqual(f"{event['id']}-{language}.mp3", take["filename"])
            if event["id"].startswith(("night_", "dark_")):
                self.assertEqual("night_start", event["category"])
        totals = {lang: sum(len(take["text"]) for _, language, take in jobs if language == lang)
                  for lang in ("sr", "en")}
        self.assertEqual({"sr": 2880, "en": 3318}, totals)
        with patch("generate_narration.api_call") as api:
            run(self.args)
            self.args.max_credits -= 1
            with self.assertRaisesRegex(NarrationError, "budžet"):
                run(self.args)
            api.assert_not_called()

    def test_regeneration_contains_only_selected_serbian_takes_and_costs_599(self):
        from generate_narration import payload_for

        self.args.catalog = self.args.catalog.with_name("narration_regeneration_catalog.json")
        self.args.event = None
        self.args.generate = False
        self.args.max_credits = 599
        jobs = list(read_catalog(self.args.catalog))
        expected = """
            win_mafia_01 win_killer_02 win_exec_01 start_05 night_01 night_06 dark_01 dark_04
            safe_01 safe_05 discuss_03 discuss_06 vote_05 result_01 no_elim_01 no_elim_02 win_town_02
        """.split()
        self.assertEqual(expected, [event["id"] for event, _, _ in jobs])
        self.assertEqual(599, sum(len(take["text"]) for _, _, take in jobs))
        for _, language, take in jobs:
            self.assertEqual("sr", payload_for(language, take)["language_code"])
        with patch("generate_narration.api_call") as api:
            run(self.args)
            self.args.max_credits = 598
            with self.assertRaisesRegex(NarrationError, "budžet"):
                run(self.args)
            self.args.output_dir = Path.home() / "MAFIJA-narration-production-originals"
            with self.assertRaisesRegex(NarrationError, "zaseban direktorijum"):
                run(self.args)
            api.assert_not_called()

    def test_comparison_includes_only_completed_matching_candidates_and_tracks_audio_changes(self):
        from generate_narration import fingerprint, payload_for
        from narration_review_server import candidate_comparisons

        self.args.catalog = self.args.catalog.with_name("narration_regeneration_catalog.json")
        takes = {take["filename"]: take for _, _, take in read_catalog(self.args.catalog)}
        directory = self.args.output_dir
        filename = "win_town_02-sr.mp3"
        file = directory / filename
        file.write_bytes(b"mock candidate one")
        self.assertEqual({}, candidate_comparisons(directory, takes))
        record = {filename: {"status": "generated", "fingerprint": fingerprint(payload_for("sr", takes[filename]))}}
        (directory / "generation-status.json").write_text(json.dumps(record))
        original = candidate_comparisons(directory, takes)
        self.assertEqual({filename}, original.keys())
        self.assertEqual("Partija je završena. Građani odnose pobedu.", original[filename]["text"])
        file.write_bytes(b"mock candidate two")
        updated = candidate_comparisons(directory, takes)
        self.assertNotEqual(original[filename]["digest"], updated[filename]["digest"])

    def test_third_attempt_has_separate_batches_and_latin_review_text(self):
        from generate_narration import plan

        self.args.catalog = self.args.catalog.with_name("narration_regeneration_v2_catalog.json")
        self.args.event = None
        self.args.generate = False
        self.args.max_credits = 254
        self.args.batch = "pilot"
        pilot, pilot_cost = plan(self.args, {})
        self.args.batch = "remaining"
        rest, rest_cost = plan(self.args, {})
        self.assertEqual({"win_mafia_01-sr.mp3", "win_exec_01-sr.mp3", "result_01-sr.mp3"},
                         {file.name for file, _, _ in pilot})
        self.assertEqual((58, 254, 9), (pilot_cost, rest_cost, len(rest)))
        self.assertEqual(12, len({file.name for file, _, _ in pilot + rest}))
        self.assertTrue(all(payload["language_code"] == "sr" for _, payload, _ in pilot + rest))
        for _, _, take in read_catalog(self.args.catalog):
            self.assertRegex(take["text"], "[А-Яа-я]")
            self.assertNotRegex(take["display_text"], "[А-Яа-я]")
        self.args.output_dir = Path.home() / "MAFIJA-narration-regeneration-sr"
        with patch("generate_narration.api_call") as api:
            with self.assertRaisesRegex(NarrationError, "zaseban direktorijum"):
                run(self.args)
            api.assert_not_called()

    def test_fourth_attempt_contains_nine_unique_serbian_jobs_for_three_sources(self):
        from generate_narration import plan

        self.args.catalog = self.args.catalog.with_name("narration_regeneration_v3_catalog.json")
        self.args.event = None
        self.args.generate = False
        self.args.max_credits = 186
        entries = list(read_catalog(self.args.catalog))
        self.assertEqual({"win_exec_01": 3, "start_05": 3, "dark_04": 3},
                         Counter(event["source_id"] for event, _, _ in entries))
        jobs, credits = plan(self.args, {})
        self.assertEqual((186, 9), (credits, len({file.name for file, _, _ in jobs})))
        self.assertTrue(all(payload["language_code"] == "sr" for _, payload, _ in jobs))
        self.args.output_dir = Path.home() / "MAFIJA-narration-regeneration-sr-v2"
        with patch("generate_narration.api_call") as api:
            with self.assertRaisesRegex(NarrationError, "zaseban direktorijum"):
                run(self.args)
            api.assert_not_called()

    def test_fifth_attempt_selects_only_three_distinct_latin_executioner_takes(self):
        from generate_narration import plan

        self.args.catalog = self.args.catalog.with_name("narration_regeneration_v4_catalog.json")
        self.args.event = None
        self.args.max_credits = 149
        jobs, credits = plan(self.args, {})
        self.assertEqual((149, 3), (credits, len(jobs)))
        self.assertEqual(3, len({payload["text"] for _, payload, _ in jobs}))
        for file, payload, _ in jobs:
            self.assertRegex(file.name, r"^win_exec_01_v4_[123]-sr\.mp3$")
            self.assertEqual("sr", payload["language_code"])
            self.assertNotRegex(payload["text"], "[А-Яа-я]")
