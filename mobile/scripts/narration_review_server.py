"""Serve the local narration review on loopback only."""
import argparse
from hashlib import sha256
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re
from urllib.parse import urlsplit

from generate_narration import fingerprint, payload_for, read_catalog

SCRIPTS = Path(__file__).resolve().parent


def entries():
    report = {row["file"]: row for row in json.loads((SCRIPTS / "narration_processing_report.json").read_text())}
    rows = []
    for event, language, take in read_catalog(SCRIPTS / "narration_catalog.json"):
        output = Path(take["filename"]).with_suffix(".m4a").name
        rows.append(dict(id=event["id"], category=event["category"], language=language, text=take["text"],
                         original=take["filename"], originalText=take.get("original_text", take["text"]),
                         file=output, seconds=report[output]["seconds"],
                         priority=event["priority"] == 100, archived=take.get("active") is False))
    return sorted(rows, key=lambda row: (row["language"] != "sr", not row["priority"],
                                          row["category"] != "win_town", row["id"] != "win_town_02"))


def candidate_comparisons(directory, takes):
    journal = directory / "generation-status.json"
    status = json.loads(journal.read_text(encoding="utf-8")) if journal.is_file() else {}
    comparisons = {}
    for filename, take in takes.items():
        file = directory / filename
        record = status.get(filename, {})
        if (record.get("status") != "generated"
                or record.get("fingerprint") != fingerprint(payload_for("sr", take))
                or not file.is_file() or file.is_symlink()):
            continue
        data = file.read_bytes()
        if data:
            comparisons[filename] = {"text": take.get("display_text", take["text"]), "digest": sha256(data).hexdigest()}
    return comparisons


def handler(originals, candidates, candidates_v2, candidates_v3, candidates_v4):
    rows = entries()
    accepted = json.loads((SCRIPTS / "narration_review/accepted.json").read_text())
    directories = {"candidate": candidates, "candidate2": candidates_v2}
    catalogs = {"candidate": "narration_regeneration_catalog.json",
                "candidate2": "narration_regeneration_v2_catalog.json"}
    takes = {key: {take["filename"]: take for _, _, take in read_catalog(SCRIPTS / catalog)}
             for key, catalog in catalogs.items()}
    links = {key: {filename: filename for filename in clips} for key, clips in takes.items()}
    for version, directory in [(3, candidates_v3), (4, candidates_v4)]:
        catalog = SCRIPTS / f"narration_regeneration_v{version}_catalog.json"
        for event, _, take in read_catalog(catalog):
            key = f"candidate{version}_{event['variant']}"
            directories[key] = directory
            takes.setdefault(key, {})[take["filename"]] = take
            links.setdefault(key, {})[f"{event['source_id']}-sr.mp3"] = take["filename"]
    media = {}
    for row in rows:
        audio_dir = originals if row["archived"] else SCRIPTS.parent / "assets/audio/narration"
        media["/production/" + row["file"]] = (audio_dir / row["file"], "audio/mp4")
        media["/original/" + row["original"]] = (originals / row["original"], "audio/mpeg")
    for key, directory in directories.items():
        for filename in takes[key]:
            media[f"/{key}/{filename}"] = (directory / filename, "audio/mpeg")

    class ReviewHandler(BaseHTTPRequestHandler):
        def do_GET(self):
            self.serve(True)

        def do_HEAD(self):
            self.serve(False)

        def serve(self, body):
            if self.headers.get("Host") != f"127.0.0.1:{self.server.server_port}":
                return self.send_error(403)
            path = urlsplit(self.path).path
            if path == "/":
                data = (SCRIPTS / "narration_review/index.html").read_bytes()
                content_type = "text/html; charset=utf-8"
            elif path == "/catalog":
                comparisons = {key: candidate_comparisons(directory, takes[key])
                               for key, directory in directories.items()}
                review_rows = []
                for row in rows:
                    clips = {}
                    for key, files in comparisons.items():
                        filename = links[key].get(row["original"])
                        clips[key] = dict(files[filename], filename=filename) if filename in files else None
                    choice = accepted.get(row["id"], {})
                    selected = clips.get(choice.get("version"))
                    accepted_version = None
                    if (selected and selected["digest"] == choice["digest"]
                            and selected["filename"] == choice.get("filename", selected["filename"])):
                        accepted_version = choice["version"]
                    review_rows.append(dict(row, **clips, acceptedVersion=accepted_version))
                data = json.dumps(review_rows, ensure_ascii=False).encode()
                content_type = "application/json; charset=utf-8"
            elif path in media and media[path][0].is_file():
                file, content_type = media[path]
                kind = path.split("/")[1]
                if kind in directories and file.name not in candidate_comparisons(
                        directories[kind], {file.name: takes[kind][file.name]}):
                    return self.send_error(404)
                data = file.read_bytes()
            else:
                return self.send_error(404)

            start, end = 0, len(data) - 1
            requested = self.headers.get("Range")
            if requested and path in media:
                match = re.fullmatch(r"bytes=(\d*)-(\d*)", requested)
                if not match or not any(match.groups()):
                    return self.send_error(416)
                first, last = match.groups()
                start = int(first) if first else max(0, len(data) - int(last))
                end = min(end, int(last)) if first and last else end
                if start > end:
                    return self.send_error(416)
                self.send_response(206)
                self.send_header("Content-Range", f"bytes {start}-{end}/{len(data)}")
            else:
                self.send_response(200)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(end - start + 1))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Content-Security-Policy", "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; media-src 'self'")
            if path in media:
                self.send_header("Accept-Ranges", "bytes")
            self.end_headers()
            if body:
                self.wfile.write(data[start:end + 1])

    return ReviewHandler


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--originals", type=Path, default=Path.home() / "MAFIJA-narration-production-originals")
    parser.add_argument("--candidates", type=Path, default=Path.home() / "MAFIJA-narration-regeneration-sr")
    parser.add_argument("--candidates-v2", type=Path, default=Path.home() / "MAFIJA-narration-regeneration-sr-v2")
    parser.add_argument("--candidates-v3", type=Path, default=Path.home() / "MAFIJA-narration-regeneration-sr-v3")
    parser.add_argument("--candidates-v4", type=Path, default=Path.home() / "MAFIJA-narration-regeneration-sr-v4")
    args = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", args.port), handler(args.originals, args.candidates, args.candidates_v2, args.candidates_v3, args.candidates_v4)) as server:
        print(f"Narration Review · http://127.0.0.1:{server.server_port}", flush=True)
        server.serve_forever()
