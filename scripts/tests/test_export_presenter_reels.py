import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


EXPORT = Path(__file__).resolve().parents[1] / "export-presenter-reels.py"


def receipt(media, unit, asset):
    return {
        "media_id": media, "vehicle_id": unit, "ig_type": "reel",
        "publication_confirmation": {
            "type": "publication_confirmed", "evidence": "graph_media_publish_response",
            "identity_source": "publisher_listing_id", "media_id": media,
            "vehicle_id": unit, "asset_name": asset,
        },
    }


def sidecar(media, unit, style, status):
    return {
        "mode": style, "listing": {"id": unit},
        "destinations": {"instagram": {"status": "published", "reel": {"media_id": media, "status": status}}},
    }


class PresenterReelsTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.registry = self.root / "published_content.jsonl"
        self.registry.touch()
        self.cues = self.root / "reel_organic_cues.jsonl"

    def ledger(self, path, *rows):
        path.write_text("".join(json.dumps(row) + "\n" for row in rows))

    def manifest(self, name, row):
        (self.root / (name + ".publish.json")).write_text(json.dumps(row))

    def export(self, check=True):
        return subprocess.run(
            [sys.executable, str(EXPORT), "--registry", str(self.registry), "--ready-dir",
             str(self.root), "--cues", str(self.cues)], capture_output=True, text=True, check=check,
        )

    def test_only_confirmed_reels_and_recognized_styles(self):
        scheduled = {"style": "spotlight", "mode": "vehicle", "vehicle_ids": ["20131"], "reel_media_id": "104"}
        self.ledger(self.cues, scheduled, {**scheduled, "reel_media_id": None})
        unconfirmed = receipt("106", "20147", "SONG PRO - Showroom.mp4")
        unconfirmed["publication_confirmation"]["evidence"] = "job_scheduled"
        self.ledger(self.registry, receipt("101", "20147", "SONG PRO - Showroom.mp4"),
                    receipt("102", "20147", "SONG PRO - Creator.mp4"), unconfirmed,
                    receipt("110", "20147", "SHOWROOM PROMO.mp4"))
        self.manifest("completed", sidecar("103", 19998, "locucao", "published"))
        self.manifest("pending", sidecar("105", "20052", "showroom", "pending"))
        self.manifest("silent", sidecar("107", "20137", "editorial", "published"))
        story = sidecar("108", 20147, "showroom", "failed")
        story["destinations"]["instagram"]["story"] = {"status": "published", "media_id": "109"}
        self.manifest("story", story)
        self.assertEqual(json.loads(self.export().stdout), {"101": "20147", "103": "19998", "104": "20131"})

    def test_invalidates_conflicting_units_comparisons_and_style_conflicts(self):
        multiple = receipt("202", "1", "CAR - Narrado.mp4")
        multiple["vehicle_ids"] = ["1", "2"]
        disagreement = receipt("203", "1", "CAR - Spotlight.mp4")
        disagreement["publication_confirmation"]["vehicle_id"] = "2"
        self.ledger(self.registry, receipt("201", "1", "CAR - Narrado.mp4"), multiple, disagreement,
                    receipt("204", "1", "CAR - Creator.mp4"), receipt("205", "2", "CAR - Narrado.mp4"))
        self.manifest("other-unit", sidecar("201", "2", "showroom", "published"))
        self.manifest("other-style", sidecar("204", "1", "showroom", "published"))
        self.ledger(self.cues, {"mode": "comparativo", "vehicle_ids": ["2"], "style": "narrado", "reel_media_id": "205"})
        self.assertEqual(json.loads(self.export().stdout), dict.fromkeys(["201", "202", "203", "204", "205"]))

    def test_missing_evidence_never_revokes_and_ordinary_reels_are_omitted(self):
        self.assertEqual(json.loads(self.export().stdout), {})
        self.ledger(self.registry, receipt("701", "", "CAR - Narrado.mp4"),
                    receipt("702", "701", "CAR - Creator.mp4"))
        self.manifest("scheduled", sidecar("703", "701", "vantage", "pending"))
        self.assertEqual(json.loads(self.export().stdout), {})

    def test_invalid_source_sends_no_partial_result(self):
        self.ledger(self.registry, receipt("101", "20147", "SONG PRO - Showroom.mp4"))
        self.cues.write_text('{"unfinished"')
        result = self.export(check=False)
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(result.stdout, "")
        self.assertNotIn("unfinished", result.stderr)

    def test_scheduled_publish_matches_the_exact_master_for_the_same_vehicle(self):
        digest = "a" * 64
        pending = sidecar("", "11", "vantage", "pending")
        pending["content_sha256"] = digest
        self.manifest("rendered", pending)
        self.ledger(self.registry,
                    {**receipt("301", "11", "master.mp4"), "publication_master_sha256": digest},
                    {**receipt("302", "12", "master.mp4"), "publication_master_sha256": digest},
                    {**receipt("303", "11", "master.mp4"), "publication_master_sha256": "b" * 64},
                    receipt("304", "11", "master.mp4"))
        self.assertEqual(json.loads(self.export().stdout), {"301": "11"})


if __name__ == "__main__":
    unittest.main()
