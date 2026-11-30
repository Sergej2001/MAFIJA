"""Integrate only SHA-verified, manually approved Serbian replacements."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from shutil import copy2
from tempfile import TemporaryDirectory

from generate_narration import fingerprint, payload_for, read_catalog
from prepare_narration import MOBILE, process_clip

SCRIPTS = MOBILE / "scripts"
AUDIO = MOBILE / "assets/audio/narration"
CATALOG = SCRIPTS / "narration_catalog.json"
REPORT = SCRIPTS / "narration_processing_report.json"
INDEX = MOBILE / "src/audio/narrationIndex.json"
ACCEPTED = SCRIPTS / "narration_review/accepted.json"


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def write(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def batches(source_root):
    for attempt in range(1, 5):
        suffix = "" if attempt == 1 else f"_v{attempt}"
        catalog = SCRIPTS / f"narration_regeneration{suffix}_catalog.json"
        folder = source_root / ("MAFIJA-narration-regeneration-sr" + suffix.replace("_", "-"))
        journal = read(folder / "generation-status.json")
        for event, _, take in read_catalog(catalog):
            variant = "candidate" if attempt == 1 else "candidate2" if attempt == 2 else f"candidate{attempt}_{event['variant']}"
            yield (event.get("source_id", event["id"]), variant), (folder, journal, take)


def approved_source(folder, journal, take, expected_digest=None):
    source = folder / take["filename"]
    record = journal.get(source.name, {})
    if record.get("status") != "generated" or record.get("fingerprint") != fingerprint(payload_for("sr", take)):
        raise ValueError(f"Generation journal does not match approved text: {source.name}")
    actual = digest(source)
    if expected_digest is not None and actual != expected_digest:
        raise ValueError(f"SHA-256 mismatch: {source.name}")
    return source, actual


def main(backup, source_root):
    selected = read(ACCEPTED)
    candidates = dict(batches(source_root))
    finale = "win_exec_01"
    version = "candidate4_2"
    finale_take = candidates[(finale, version)]
    final_text = "Njegov plan je uspeo. Dželat je pobednik ove partije."
    if finale_take[2]["text"] != final_text:
        raise ValueError("Unexpected Executioner candidate text")
    file, sha = approved_source(*finale_take)
    selected[finale] = dict(version=version, filename=file.name, text=final_text, digest=sha)
    if len(selected) != 16 or "dark_04" in selected:
        raise ValueError("Expected 16 approved Serbian replacements")

    catalog, report, index = map(read, (CATALOG, REPORT, INDEX))
    events = {event["id"]: event for event in catalog["events"]}
    measurements = {entry["file"]: entry for entry in report}
    runtime = {entry["id"]: entry for entry in index}
    english = {path.name: digest(path) for path in AUDIO.glob("*-en.m4a")}
    if len(english) != 80:
        raise ValueError("Expected 80 English recordings")
    outputs = []
    with TemporaryDirectory() as temp:
        scratch = Path(temp)
        for clip_id, choice in selected.items():
            folder, journal, take = candidates[(clip_id, choice["version"])]
            source, sha = approved_source(folder, journal, take, choice["digest"])
            display_text = take.get("display_text", take["text"])
            choice.update(filename=source.name, text=display_text)
            event = events[clip_id]
            output = scratch / f"{clip_id}-sr.m4a"
            measurement = process_clip(source, output, scratch, "sr", event["max_duration_seconds"])
            if measurement["seconds"] > measurement["max_seconds"]:
                raise ValueError(f"Approved candidate exceeds duration ceiling: {output.name}")
            measurement.update(source_file=source.name, source_sha256=sha, source_version=choice["version"])
            measurements[output.name].update(measurement)
            runtime[clip_id]["sr"] = measurement["seconds"]
            catalog_take = event["takes"]["sr"]
            catalog_take.setdefault("original_text", catalog_take["text"])
            catalog_take.update(text=display_text,
                                source=dict(version=choice["version"], filename=source.name, sha256=sha))
            outputs.append(output)

        backup.mkdir(parents=True, exist_ok=False)
        for path in [CATALOG, REPORT, INDEX, ACCEPTED, *(AUDIO / output.name for output in outputs)]:
            copy2(path, backup / path.name)
        write(backup / "english-sha256.json", english)
        for output in outputs:
            copy2(output, AUDIO / output.name)
        write(CATALOG, catalog)
        write(REPORT, report)
        write(INDEX, index)
        write(ACCEPTED, selected)
    if {path.name: digest(path) for path in AUDIO.glob("*-en.m4a")} != english:
        raise ValueError("English recording changed")
    print(f"Integrated {len(outputs)} Serbian clips; unchanged English recordings: {len(english)}")
    print(f"Backup: {backup}")
    print(f"Executioner source SHA-256: {selected[finale]['digest']}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--backup", required=True, type=Path)
    parser.add_argument("--source-root", type=Path, default=Path.home())
    args = parser.parse_args()
    main(args.backup, args.source_root)
