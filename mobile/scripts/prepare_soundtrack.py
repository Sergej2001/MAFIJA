"""Convert approved local originals using Python standard library and macOS afconvert."""
import argparse
from array import array
import json
import math
from pathlib import Path
import struct
import subprocess
from tempfile import TemporaryDirectory
import wave

# key, input name, start offset after leading silence, source span, loop overlap
MUSIC = (
    ("home", "Dances and Dames.mp3", 0, 56, .10),
    ("lobby", "I Knew a Guy.mp3", 0, 51.2, .10),
    ("reveal", "Darkest Child.mp3", 0, 60, .10),
    ("night", "Covert Affair.mp3", 0, 56.47, .12),
    ("voting", "Hitman.mp3", 0, 50.53, .10),
    ("win-mafia", "Black Vortex.mp3", 38, 12, 0),
    ("win-town", "Heroic Age.mp3", 18, 12, 0),
    ("win-serial", "Unseen Horrors.mp3", 14, 12, 0),
    ("win-jester", "Scheming Weasel faster.mp3", 0, 12, 0),
    ("win-executioner", "Death and Axes.mp3", 8, 12, 0),
    ("draw", "Dark Times.mp3", 8, 12, 0),
)
AMBIENCE = (
    ("rain", "856815.wav", 0, None, 0),  # Artist's original seamless loop
    ("bar", "828867.wav", 0, 28, .25),
    ("birds", "798842.mp3", 0, 7, 0),
    ("city", "380687.aiff", 0, 55, .40),
    ("clock", "813355.m4a", 2, 16, 0),
)
RATE = 44100
CHANNELS = 2


def allow_pcm_wave(path):
    # Older Python wave readers cannot open the extensible PCM header afconvert
    # emits for some inputs. Its basic PCM fields and sample data are unchanged.
    with path.open("r+b") as stream:
        header = stream.read(12)
        if header[:4] != b"RIFF" or header[8:] != b"WAVE":
            raise ValueError(f"Unexpected decoded WAVE header: {path.name}")
        while chunk := stream.read(8):
            name, size = struct.unpack("<4sI", chunk)
            start = stream.tell()
            if name == b"fmt ":
                fields = stream.read(size)
                encoding = struct.unpack_from("<H", fields)[0]
                if encoding == 1:
                    return
                pcm_subformat = bytes.fromhex("0100000000001000800000aa00389b71")
                if encoding != 0xFFFE or fields[24:40] != pcm_subformat or fields[14:16] != fields[18:20]:
                    raise ValueError(f"Unexpected decoded PCM format: {path.name}")
                stream.seek(start)
                stream.write(b"\x01\x00")
                return
            stream.seek(start + size + size % 2)
        raise ValueError(f"Missing decoded WAVE format: {path.name}")


def prepare(source, target, offset, span, overlap, is_music):
    with TemporaryDirectory() as directory:
        decoded = Path(directory) / "decoded.wav"
        edited = Path(directory) / "edited.wav"
        subprocess.run(["afconvert", "-f", "WAVE", "-d", f"LEI16@{RATE}",
                        "-c", str(CHANNELS), source, decoded], check=True)
        allow_pcm_wave(decoded)
        with wave.open(str(decoded)) as stream:
            count = stream.getnframes()
            samples = array("h", stream.readframes(count))

        window = RATE // 50 * CHANNELS
        first = 0
        if is_music or target.stem == "birds":
            # Leave a small pre-roll before the first window over roughly -46 dBFS peak.
            for start in range(0, min(len(samples), window * 400), window):
                if max(map(abs, samples[start:start + window]), default=0) > 164:
                    first = max(0, start - 2 * window) // CHANNELS
                    break
        start = first + round(offset * RATE)
        end = count if span is None else start + round(span * RATE)
        if end > count or start >= end:
            raise ValueError(f"Source is too short for selected passage: {source.name}")
        section = samples[start * CHANNELS:end * CHANNELS]
        del samples

        join = round(overlap * RATE) * CHANNELS
        if join:
            for index in range(join):
                progress = (index // CHANNELS) / (join // CHANNELS - 1)
                weight = (1 - math.cos(math.pi * progress)) / 2
                tail = len(section) - join + index
                section[tail] = round(section[tail] * (1 - weight) + section[index] * weight)
            del section[:join]

        rms = math.sqrt(sum(sample * sample for sample in section) / len(section))
        peak = max(map(abs, section))
        if not rms:
            raise ValueError(f"Selected passage is silent: {source.name}")
        target_dbfs = -19 if is_music else -28 if target.stem == "clock" else -24
        target_rms = 10 ** (target_dbfs / 20) * 32767
        gain = min(target_rms / rms, 26027 / peak)
        if is_music:
            gain = min(gain, 4)
        fade_in = round(RATE * (.14 if is_music else .28))
        fade_out = round(RATE * (.7 if is_music else .55))
        one_shot = not overlap and span is not None and target.stem != "clock"
        frames = len(section) // CHANNELS
        for index, sample in enumerate(section):
            frame = index // CHANNELS
            envelope = min(1, frame / fade_in, (frames - 1 - frame) / fade_out) if one_shot else 1
            section[index] = round(sample * gain * envelope)

        with wave.open(str(edited), "wb") as stream:
            stream.setparams((CHANNELS, 2, RATE, 0, "NONE", "PCM"))
            stream.writeframes(section.tobytes())
        output = Path(directory) / target.name
        subprocess.run(["afconvert", "-f", "m4af", "-d", "aac", "-b",
                        "96000" if is_music else "64000", edited, output], check=True)
        target.write_bytes(output.read_bytes())
        return {"key": target.stem, "source": source.name, "startSeconds": round(start / RATE, 3),
                "seconds": round(frames / RATE, 3), "bytes": target.stat().st_size}


def find_original(directory, name):
    exact = directory / name
    if exact.is_file() or not exact.stem.isdecimal():
        return exact
    matches = sorted(path for path in directory.glob(f"{exact.stem}__*{exact.suffix}") if path.is_file())
    if len(matches) > 1:
        raise ValueError(f"Multiple originals match Freesound ID {exact.stem}; keep a single copy")
    return matches[0] if matches else exact


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("originals", type=Path)
    parser.add_argument("--bar-reviewed", action="store_true",
                        help="Include bar audio after listening and confirming no intelligible speech or third-party music.")
    args = parser.parse_args()
    mobile = Path(__file__).resolve().parents[1]
    output = mobile / "assets/audio/soundtrack"
    output.mkdir(parents=True, exist_ok=True)

    for key, name, offset, span, overlap in MUSIC + AMBIENCE:
        source = find_original(args.originals, name)
        if not source.is_file():
            print(f"Pending original: {name}")
            continue
        if key == "bar" and not args.bar_reviewed:
            print("Pending listening review: 828867.wav")
            continue
        result = prepare(source, output / f"{key}.m4a", offset, span, overlap,
                         any(key == music[0] for music in MUSIC))
        print(json.dumps(result, ensure_ascii=False))

    manifest = ["// Generated by mobile/scripts/prepare_soundtrack.py.",
                "import type { AudioSource } from './manager';",
                "", "export const soundtrack: Readonly<Record<string, AudioSource>> = {"]
    for key, *_ in MUSIC + AMBIENCE:
        if (output / f"{key}.m4a").is_file():
            manifest.append(f"  '{key}': require('../../assets/audio/soundtrack/{key}.m4a'),")
    (mobile / "src/audio/soundtrack.ts").write_text("\n".join([*manifest, "};", ""]), encoding="utf8")


if __name__ == "__main__":
    main()
