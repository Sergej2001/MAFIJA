"""Generate development-only narration originals with ElevenLabs."""
import argparse
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
from urllib.error import HTTPError, URLError
from urllib.request import HTTPRedirectHandler, Request, build_opener

MODEL = "eleven_v4"
VOICE = "gj8FhZgVxv1DkXq2Dm8b"
FORMAT = "mp3_44100_128"
SETTINGS = {"stability": 0.50, "similarity_boost": 0.75}
BASE_URL = "https://api.elevenlabs.io"
REPO = Path(__file__).resolve().parents[2]
LANGUAGES = ("sr", "en")


class NarrationError(Exception):
    pass


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def api_call(key, path, payload=None):
    headers = {"xi-api-key": key, "Accept": "application/json"}
    body = None
    if payload is not None:
        headers.update({"Accept": "audio/mpeg", "Content-Type": "application/json"})
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    try:
        with build_opener(NoRedirect()).open(Request(BASE_URL + path, body, headers), timeout=90) as response:
            return response.headers, response.read()
    except HTTPError as error:
        with error:
            raise NarrationError(f"HTTP {error.code}") from None
    except (URLError, OSError):
        raise NarrationError("Greška mreže ili istekao rok zahteva") from None


def read_catalog(path):
    events = json.loads(path.read_text(encoding="utf-8"))
    if events["version"] not in (1, 2):
        raise NarrationError("Nepodržana verzija kataloga")
    if not events["events"]:
        raise NarrationError("Katalog je prazan. Dodaj odobrene tekstove pre generisanja.")
    languages = LANGUAGES if events["version"] == 1 else ("sr",)
    identifiers, filenames = set(), set()
    for event in events["events"]:
        identity = event["id"], event["variant"]
        if event["id"] in identifiers or not all(re.fullmatch(r"[a-z0-9_-]+", item)
                                               for item in (*identity, event["category"])):
            raise NarrationError("Neispravan ili dupliran ID/varijanta događaja")
        identifiers.add(event["id"])
        if type(event["priority"]) is not int or not 0 < event["max_duration_seconds"] < float("inf"):
            raise NarrationError("Neispravan prioritet ili maksimalno trajanje")
        if set(event["takes"]) != set(languages):
            raise NarrationError("Jezici snimka ne odgovaraju verziji kataloga")
        for language in languages:
            take = event["takes"][language]
            filename = take["filename"]
            if events["version"] == 2 and filename != f"{event['id']}-sr.mp3":
                raise NarrationError("Katalog ponavljanja prihvata samo imenovane srpske snimke")
            if (not re.fullmatch(r"[a-z0-9_-]+\.mp3", filename) or filename in filenames
                    or take["status"] != "pending" or not take["text"].strip()):
                raise NarrationError("Neispravan ili dupliran zapis snimka")
            filenames.add(filename)
            yield event, language, take


def payload_for(language, take):
    return {"model_id": MODEL, "text": take["text"], "language_code": language, "voice_settings": SETTINGS}


def fingerprint(payload):
    data = json.dumps([VOICE, FORMAT, payload], sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(data.encode("utf-8")).hexdigest()


def write_state(path, state):
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(state, indent=2) + "\n", encoding="utf-8")
    os.replace(temporary, path)


def plan(args, state):
    jobs, totals = [], dict.fromkeys(LANGUAGES, 0)
    matched = False
    for event, language, take in read_catalog(args.catalog):
        if (take.get("active") is False
                or (args.event and args.event != event["id"])
                or (args.variant and args.variant != event["variant"])
                or (getattr(args, "batch", None) and args.batch != event.get("batch"))
                or (args.category and args.category != event["category"])
                or (args.language and args.language != language)):
            continue
        matched = True
        file = args.output_dir / take["filename"]
        payload = payload_for(language, take)
        digest = fingerprint(payload)
        previous = state.get(file.name, {})
        if file.exists():
            if (file.is_symlink() or not file.is_file() or not file.stat().st_size
                    or previous.get("fingerprint") != digest
                    or previous.get("status") not in {"generated", "in_progress"}):
                raise NarrationError(f"Postojeći fajl zahteva proveru: {file.name}")
            print(f"Preskačem postojeći snimak: {file.name}")
            continue
        if previous and not (args.retry_unfinished and previous.get("fingerprint") == digest
                             and previous.get("status") in {"failed", "in_progress"}):
            raise NarrationError(f"Nedovršen ili promenjen zapis: {file.name}. Proveri stanje i prethodnu naplatu.")
        totals[language] += len(take["text"])
        jobs.append((file, payload, digest))
    if not matched:
        raise NarrationError("Nema snimaka za izabrane filtere")
    required = sum(totals.values())
    print(f"Za generisanje: SR {totals['sr']} i EN {totals['en']} karaktera. Procena: {required} kredita.")
    if required > args.max_credits:
        raise NarrationError(f"Procena prelazi lokalni budžet od {args.max_credits} kredita")
    return jobs, required


def run(args):
    catalog = json.loads(args.catalog.read_text(encoding="utf-8"))
    if catalog["version"] == 2:
        parents = (args.output_dir.resolve(), *args.output_dir.resolve().parents)
        originals = ("MAFIJA-narration-originals", "MAFIJA-narration-production-originals")
        if any(event.get("batch") for event in catalog["events"]):
            originals += ("MAFIJA-narration-regeneration-sr",)
        if any("source_id" in event for event in catalog["events"]):
            originals += ("MAFIJA-narration-regeneration-sr", "MAFIJA-narration-regeneration-sr-v2",
                          "MAFIJA-narration-regeneration-sr-v3")
        if any((Path.home() / directory).resolve() in parents for directory in originals):
            raise NarrationError("Katalog ponavljanja zahteva zaseban direktorijum za nove snimke")
    journal = args.output_dir / "generation-status.json"
    if not args.generate:
        state = json.loads(journal.read_text()) if journal.exists() else {}
        plan(args, state)
        return

    key = os.environ.get("ELEVENLABS_API_KEY")
    if not key:
        raise NarrationError("Postavi ELEVENLABS_API_KEY u lokalnom okruženju")
    args.output_dir.mkdir(mode=0o700, parents=True, exist_ok=True)
    with (args.output_dir / ".generation.lock").open("a") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise NarrationError("Generisanje već radi u tom direktorijumu") from None
        state = json.loads(journal.read_text()) if journal.exists() else {}
        jobs, required = plan(args, state)
        if not jobs:
            return
        models = json.loads(api_call(key, "/v1/models")[1])
        model = next((entry for entry in models if entry["model_id"] == MODEL), {})
        if not model.get("can_do_text_to_speech"):
            raise NarrationError(f"Nalog ili ključ nema TTS pristup modelu {MODEL}")
        rate = model.get("model_rates") or {}
        if rate.get("character_cost_multiplier", 1) > 1 or model.get("token_cost_factor", 1) > 1:
            raise NarrationError("API prijavljuje višu cenu od lokalne procene")
        supported = {entry["language_id"] for entry in model.get("languages", [])}
        limit = model.get("maximum_text_length_per_request") or 100_000
        if any(payload["language_code"] not in supported or len(payload["text"]) > limit for _, payload, _ in jobs):
            raise NarrationError("Model za ovaj nalog ne podržava traženi jezik ili dužinu")
        subscription = json.loads(api_call(key, "/v1/user/subscription")[1])
        available = subscription["character_limit"] - subscription["character_count"]
        if required > available:
            raise NarrationError(f"Nedovoljno kredita u pretplati: dostupno {max(0, available)}")

        for file, payload, digest in jobs:
            state[file.name] = {"status": "in_progress", "fingerprint": digest}
            write_state(journal, state)
            try:
                headers, data = api_call(key, f"/v1/text-to-speech/{VOICE}?output_format={FORMAT}", payload)
                if headers.get_content_type() not in {"audio/mpeg", "audio/mp3"} or not data:
                    raise NarrationError("API nije vratio MP3 audio")
                temporary = file.with_suffix(".part")
                temporary.write_bytes(data)
                os.replace(temporary, file)
            except (NarrationError, OSError) as error:
                reason = str(error) if isinstance(error, NarrationError) else "Lokalni upis nije uspeo"
                state[file.name].update(status="failed", error=reason)
                write_state(journal, state)
                raise NarrationError(f"{file.name}: {reason}. Proveri prethodnu naplatu pre ponavljanja.") from None
            state[file.name].update(status="generated")
            write_state(journal, state)
            print(f"Sačuvano: {file.name}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--catalog", type=Path, default=Path(__file__).with_name("narration_catalog.json"))
    parser.add_argument("--output-dir", type=Path, default=Path.home() / "MAFIJA-narration-originals")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--generate", action="store_true", help="Dozvoli naplative zahteve")
    mode.add_argument("--dry-run", action="store_true", help="Lokalna procena (podrazumevano)")
    parser.add_argument("--event")
    parser.add_argument("--variant")
    parser.add_argument("--language", choices=LANGUAGES)
    parser.add_argument("--category")
    parser.add_argument("--batch", choices=("pilot", "remaining"))
    parser.add_argument("--max-credits", type=int, default=39243)
    parser.add_argument("--retry-unfinished", action="store_true", help="Ponovi nakon ručne provere naplate")
    args = parser.parse_args()
    args.output_dir = args.output_dir.resolve()
    if args.max_credits < 0 or REPO in (args.output_dir, *args.output_dir.parents):
        parser.error("Budžet mora biti nenegativan, a originali van radnog stabla")
    try:
        run(args)
    except NarrationError as error:
        parser.exit(1, f"{error}\n")
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        parser.exit(1, "Neispravan katalog, lokalno stanje ili API odgovor.\n")
    except KeyboardInterrupt:
        parser.exit(130, "Prekinuto. Proveri naplatu nedovršenog snimka pre ponavljanja.\n")


if __name__ == "__main__":
    main()
