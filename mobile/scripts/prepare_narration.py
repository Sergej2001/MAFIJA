"""Prepare local narration originals with NumPy, SoundFile and macOS afconvert."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

import numpy as np
import soundfile as sf

from generate_narration import fingerprint, payload_for, read_catalog

MOBILE = Path(__file__).resolve().parents[1]


def convert(source, target, *options):
    subprocess.run(["afconvert", *options, source, target], check=True)


def db(value):
    return round(20 * np.log10(max(float(value), 1e-10)), 2)


def peak(signal):
    return np.max(np.abs(signal))


def process_clip(source, output, scratch, language, max_seconds):
    channels, hz = sf.read(source, always_2d=True)
    audio = channels.mean(axis=1)
    if not len(audio) or not np.isfinite(audio).all() or peak(audio) < .01:
        raise ValueError(f"Invalid or silent audio: {source.name}")
    # Find speech with 20 ms RMS windows and preserve breathing room and inner pauses.
    window = max(1, hz // 50)
    frames = np.pad(audio, (0, (-len(audio)) % window)).reshape(-1, window)
    rms = np.sqrt(np.mean(frames ** 2, axis=1))
    active = np.flatnonzero(rms >= max(.002, rms.max() * .015))
    start = max(0, int(active[0]) * window - int(.10 * hz))
    end = min(len(audio), (int(active[-1]) + 1) * window + int(.18 * hz))
    clip = audio[start:end].copy()
    fade = min(len(clip) // 2, hz // 100)
    clip[:fade] *= np.linspace(0, 1, fade)
    clip[-fade:] *= np.linspace(1, 0, fade)
    voiced = rms[rms >= rms.max() * .12]
    voiced_rms = np.sqrt(np.mean(voiced ** 2))
    gain = min(.125 / voiced_rms, .63 / peak(clip))
    sf.write(scratch / "prepared.wav", clip * gain, hz, subtype="PCM_16")
    convert(scratch / "prepared.wav", output, "-f", "m4af", "-d", "aac@44100", "-b", "64000")
    decoded = scratch / "decoded.caf"
    convert(output, decoded, "-f", "caff", "-d", "LEI16")
    samples, rate = sf.read(decoded)
    if samples.ndim != 1 or rate != 44100 or not len(samples) or peak(samples) >= .99:
        raise ValueError(f"Invalid or clipping production audio: {output.name}")
    duration = len(samples) / rate
    frame_size = rate // 50
    output_frames = np.pad(samples, (0, (-len(samples)) % frame_size)).reshape(-1, frame_size)
    output_rms = np.sqrt(np.mean(output_frames ** 2, axis=1))
    output_voiced = output_rms[output_rms >= output_rms.max() * .12]
    return dict(file=output.name, language=language, original_bytes=source.stat().st_size,
                       original_seconds=round(len(audio) / hz, 3), original_peak_dbfs=db(peak(channels)),
                       original_full_scale_samples=int(np.count_nonzero(np.abs(channels) >= 1)),
                       leading_trim_seconds=round(start / hz, 3), trailing_trim_seconds=round((len(audio) - end) / hz, 3),
                       original_voiced_rms_dbfs=db(voiced_rms),
                       voiced_rms_dbfs=db(np.sqrt(np.mean(output_voiced ** 2))),
                       gain_db=db(gain), seconds=round(duration, 3), peak_dbfs=db(peak(samples)),
                       bytes=output.stat().st_size, max_seconds=max_seconds)


def lookup_selected_source(take, source_root):
    provenance = take["source"]
    version = provenance["version"]
    attempt = 1 if version == "candidate" else int(version.removeprefix("candidate").split("_")[0])
    suffix = "" if attempt == 1 else f"-v{attempt}"
    source = source_root / f"MAFIJA-narration-regeneration-sr{suffix}" / provenance["filename"]
    if sha256(source.read_bytes()).hexdigest() != provenance["sha256"]:
        raise ValueError(f"SHA-256 mismatch: {source.name}")
    return source


def prepare(originals, destination):
    jobs = list(read_catalog(Path(__file__).with_name("narration_catalog.json")))
    expected = {take["filename"] for _, _, take in jobs}
    if len(jobs) != 160 or expected != {file.name for file in originals.glob("*.mp3")}:
        raise ValueError("Originals must match the 160 production MP3 files")
    journal = json.loads((originals / "generation-status.json").read_text())
    report, index, requires = [], [], []
    destination.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as temp:
        scratch = Path(temp)
        for event, language, take in jobs:
            source = originals / take["filename"]
            if "source" in take:
                source = lookup_selected_source(take, originals.parent)
            else:
                state = journal.get(source.name, {})
                if state.get("status") != "generated" or state.get("fingerprint") != fingerprint(payload_for(language, take)):
                    raise ValueError(f"Generation journal does not match catalog: {source.name}")
            key = take["filename"].removesuffix(".mp3")
            included = take.get("active", True)
            output = (destination if included else scratch) / (key + ".m4a")
            measurement = process_clip(source, output, scratch, language, event["max_duration_seconds"])
            if "source" in take:
                provenance = take["source"]
                measurement.update(source_file=source.name, source_sha256=provenance["sha256"],
                                   source_version=provenance["version"])
            report.append(measurement)
            if included:
                requires.append(f"  '{key}': require('../../assets/audio/narration/{output.name}'),")
            if language == "sr":
                index.append(dict(id=event["id"], category=event["category"], priority=event["priority"]))
            index[-1][language] = measurement["seconds"] if included else None
    return report, index, requires


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("originals", type=Path)
    args = parser.parse_args()
    report, index, requires = prepare(args.originals, MOBILE / "assets/audio/narration")
    (MOBILE / "scripts/narration_processing_report.json").write_text(json.dumps(report, indent=2) + "\n")
    (MOBILE / "src/audio/narrationIndex.json").write_text(json.dumps(index, indent=2) + "\n")
    (MOBILE / "src/audio/narrationAssets.ts").write_text("\n".join([
        "// Generated by mobile/scripts/prepare_narration.py.",
        "import type { AudioSource } from './manager';", "",
        "export const narrationAssets: Readonly<Record<string, AudioSource>> = {", *requires, "};", "",
    ]))
