"""Print presenter Reel associations from AUTOADS receipts, or null for contradictory evidence."""

import argparse
import json
import re
import sys
from collections import defaultdict
from pathlib import Path


REGISTRY = Path("/squads/netcar-cronograma/_memory/published_content.jsonl")
READY_DIR = Path("/data/videos/prontos")
CUES = Path("/data/netcar/reel_organic_cues.jsonl")
PRESENTER = {"locucao", "locução", "narrado", "showroom", "spotlight", "kinetic", "vantage"}
OTHER = {"apex", "capcut", "cinema", "comparativo", "creator", "dinamico", "dynamic",
         "editorial", "lookbook", "mosaico"}


def positive_id(value):
    value = str(value)
    return value if re.fullmatch(r"[1-9][0-9]*", value) else ""


def master_style(name):
    # Publisher's named master variant, e.g. "SONG PRO - Showroom.mp4".
    match = re.fullmatch(r".+ - ([\w]+)\.mp4", str(name), flags=re.IGNORECASE)
    return match.group(1).lower() if match else ""


def dict_value(parent, key):
    value = parent.get(key)
    return value if isinstance(value, dict) else {}


def vehicle_ids(record):
    ids = record.get("vehicle_ids", [])
    return ids if isinstance(ids, list) else [""]


def json_lines(path):
    with path.open(encoding="utf-8") as source:
        for line in source:
            if line.strip():
                row = json.loads(line)
                if not isinstance(row, dict):
                    raise ValueError("Invalid registry record")
                yield row


def confirmed_reels(registry, ready_dir, cues):
    formats_by_master = defaultdict(set)
    for path in ready_dir.iterdir():
        if not path.name.endswith(".publish.json"):
            continue
        with path.open(encoding="utf-8") as source:
            row = json.load(source)
        if not isinstance(row, dict):
            raise ValueError("Invalid publication manifest")
        instagram = dict_value(dict_value(row, "destinations"), "instagram")
        reel = dict_value(instagram, "reel")
        unit = positive_id(dict_value(row, "listing").get("id"))
        styles = [str(row.get("mode", "")).lower(), master_style(row.get("mp4_filename"))]
        digest = row.get("content_sha256")
        if unit and isinstance(digest, str) and re.fullmatch(r"[0-9a-f]{64}", digest):
            formats_by_master[unit, digest].update(styles)
        # The Story or YouTube may have succeeded separately from the Reel.
        if reel.get("status") == "published":
            yield reel.get("media_id"), [unit], styles

    for row in json_lines(registry):
        receipt = dict_value(row, "publication_confirmation")
        if (row.get("ig_type") != "reel" or receipt.get("type") != "publication_confirmed"
                or receipt.get("evidence") != "graph_media_publish_response"
                or receipt.get("identity_source") != "publisher_listing_id"
                or positive_id(receipt.get("media_id")) != positive_id(row.get("media_id"))):
            continue
        units = [row.get("vehicle_id"), receipt.get("vehicle_id"), *vehicle_ids(row), *vehicle_ids(receipt)]
        styles = [master_style(receipt.get("asset_name"))]
        # Scheduled reuses can have an unsuffixed filename and their own Graph receipt.
        master_key = positive_id(row.get("vehicle_id")), str(row.get("publication_master_sha256", ""))
        styles.extend(formats_by_master.get(master_key, ()))
        yield row.get("media_id"), units, styles

    # The scheduled runner writes these receipts after publish_reel returns an Instagram media ID.
    if cues.exists():
        for row in json_lines(cues):
            mode = row.get("mode")
            if mode in ("vehicle", "comparativo"):
                style = "comparativo" if mode == "comparativo" else str(row.get("style", "")).lower()
                yield row.get("reel_media_id"), vehicle_ids(row), [style]


def presenter_reels(registry, ready_dir, cues):
    owners = defaultdict(set)
    narrated = set()
    excluded = set()
    for raw_id, units, styles in confirmed_reels(registry, ready_dir, cues):
        media = positive_id(raw_id)
        if not media:
            continue
        owners[media].update(positive_id(unit) for unit in units)
        if PRESENTER.intersection(styles):
            narrated.add(media)
        if OTHER.intersection(styles):
            excluded.add(media)
    result = {}
    for media, units in owners.items():
        # An explicit contradiction revokes an earlier mapping. An absent source proves nothing.
        if len(units - {""}) > 1 or (media in narrated and media in excluded):
            result[media] = None
        elif media in narrated and len(units) == 1 and "" not in units:
            result[media] = next(iter(units))
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--registry", type=Path, default=REGISTRY)
    parser.add_argument("--ready-dir", type=Path, default=READY_DIR)
    parser.add_argument("--cues", type=Path, default=CUES)
    args = parser.parse_args()
    try:
        result = presenter_reels(args.registry, args.ready_dir, args.cues)
    except (OSError, ValueError):
        sys.exit("Falha ao ler os registros de publicação do AUTOADS.")
    print(json.dumps(result, sort_keys=True, separators=(",", ":")))
