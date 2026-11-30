"""Compare the 24 AAC finales with every original finale using PCM correlation.

Requires NumPy and SoundFile. Optionally run local whisper.cpp with a preloaded
multilingual model to produce comparison hints, not listening verdicts.
"""
import argparse
from difflib import SequenceMatcher
import json
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory
import unicodedata

import numpy as np
import soundfile as sf

from generate_narration import read_catalog
from prepare_narration import lookup_selected_source

SCRIPTS = Path(__file__).resolve().parent


def mono_at_rate(path, rate):
    samples, source_rate = sf.read(path, always_2d=True)
    mono = samples.mean(axis=1)
    return np.interp(np.arange(round(len(mono) * rate / source_rate)) * source_rate / rate,
                     np.arange(len(mono)), mono)


def match_score(short, reference):
    # Trim boundaries and encoder delay may move the same speech slightly.
    length = 1 << (len(short) + len(reference) - 1).bit_length()
    cross = np.fft.irfft(np.fft.rfft(short, length) * np.fft.rfft(reference[::-1], length), length)
    return float(np.max(np.abs(cross)) / (np.linalg.norm(short) * np.linalg.norm(reference)))


def audit(originals):
    sources = {
        Path(take["filename"]).stem: lookup_selected_source(take, originals.parent)
        if "source" in take else originals / take["filename"]
        for event, _, take in read_catalog(SCRIPTS / "narration_catalog.json") if event["priority"] == 100
    }
    if len(sources) != 24:
        raise ValueError("Expected exactly 24 finale clips")
    rate = 8000
    reference = {name: mono_at_rate(path, rate) for name, path in sources.items()}
    audit_rows = []
    with TemporaryDirectory() as temp:
        for name in sources:
            file = SCRIPTS.parent / "assets/audio/narration" / (name + ".m4a")
            decoded = Path(temp) / (name + ".caf")
            subprocess.run(["afconvert", "-f", "caff", "-d", "LEI16", file, decoded], check=True)
            signal = mono_at_rate(decoded, rate)
            ranked = sorted(((match_score(signal, audio), key) for key, audio in reference.items()), reverse=True)
            score, best = ranked[0]
            if best != name or score < .85:
                raise ValueError(f"Unexpected audio match: {name} -> {best} ({score:.3f})")
            audit_rows.append({"file": file.name, "matching_original": sources[best].name,
                               "correlation": round(score, 4), "next_best": round(ranked[1][0], 4)})
    return audit_rows


def words(text):
    return re.findall(r"[^\W_]+", unicodedata.normalize("NFKC", text).casefold())


def transcribe(originals, model, language):
    if not model.is_file():
        raise ValueError("Provide an existing local multilingual whisper.cpp model")
    rows = []
    with TemporaryDirectory() as temp:
        for _, lang, take in read_catalog(SCRIPTS / "narration_catalog.json"):
            if language and lang != language:
                continue
            sample = Path(temp) / "speech.wav"
            source = lookup_selected_source(take, originals.parent) if "source" in take else originals / take["filename"]
            sf.write(sample, mono_at_rate(source, 16000), 16000, subtype="PCM_16")
            target = Path(temp) / "transcript"
            target.with_suffix(".txt").unlink(missing_ok=True)
            subprocess.run(["whisper-cli", "-m", model, "-l", lang, "-f", sample, "-otxt", "-of", target],
                           check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            actual = target.with_suffix(".txt").read_text().strip()
            rows.append({"original": source.name, "language": lang, "expected": take["text"],
                         "transcript": actual,
                         "word_similarity": round(SequenceMatcher(None, words(take["text"]), words(actual)).ratio(), 3)})
    return rows


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("originals", type=Path)
    parser.add_argument("--whisper-model", type=Path)
    parser.add_argument("--language", choices=["sr", "en"])
    args = parser.parse_args()
    rows = transcribe(args.originals, args.whisper_model, args.language) if args.whisper_model else audit(args.originals)
    print(json.dumps(rows, ensure_ascii=False, indent=2))
