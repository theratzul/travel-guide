#!/usr/bin/env python3
"""Local HTTP server and JSON/image persistence API for Travel Guide Bogdan."""

from __future__ import annotations

import argparse
import base64
import json
import mimetypes
import os
import re
import threading
import time
import uuid
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse

BASE_DIR = Path(__file__).resolve().parent
PUBLIC_DIR = BASE_DIR / "public"
DATA_DIR = BASE_DIR / "data"
UPLOADS_DIR = DATA_DIR / "uploads"
DB_PATH = DATA_DIR / "guide-data.json"

MAX_UPLOAD_BYTES = 12 * 1024 * 1024  # 12 MB limit for photo uploads
ALLOWED_IMAGE_EXTS = {
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
}

DB_LOCK = threading.Lock()

DEFAULT_DATA = {
    "profile": {
        "title": "Travel Guide Bogdan",
        "subtitle": "Harta Pelerinului & Jurnal Culinar Bizantin",
        "motto": "In cruce salus — Călătorii, locuri binecuvântate și gusturi autentice",
    },
    "pins": [
        {
            "id": "pin-putna",
            "title": "Mănăstirea Putna & Bucovina",
            "country": "România",
            "lat": 47.8662,
            "lng": 25.5966,
            "checked": True,
            "category": "ambele",
            "placeComment": "Inima spirituală a Moldovei lui Ștefan cel Mare. Atmosferă de liniște deplină, ziduri de piatră și muzeu cu broderii liturgice bizantine.",
            "foodComment": "Păstrăv afumat în cobză de brad, ciorbă rădăuțeană autentică și poale-n brâu calde cu brânză dulce.",
            "photoUrl": "/assets/sample-bucovina.jpg",
            "rating": 5,
            "visitedDate": "2026-08-15",
            "createdAt": "2026-08-15T10:00:00Z",
            "updatedAt": "2026-08-15T10:00:00Z",
        },
        {
            "id": "pin-meteora",
            "title": "Sfânta Meteora",
            "country": "Grecia",
            "lat": 39.7217,
            "lng": 21.6306,
            "checked": True,
            "category": "ambele",
            "placeComment": "Mănăstiri suspendate între cer și pământ pe stâncile Tesaliei. Apusul de pe terasa Marelui Meteor îți taie răsuflarea.",
            "foodComment": "Miel gătit lent la cuptor cu lămâie și oregano în Kalambaka, pâine coaptă pe vatră și brânză feta cu ulei de măsline.",
            "photoUrl": "/assets/sample-meteora.jpg",
            "rating": 5,
            "visitedDate": "2026-09-10",
            "createdAt": "2026-09-10T14:30:00Z",
            "updatedAt": "2026-09-10T14:30:00Z",
        },
        {
            "id": "pin-constantinopol",
            "title": "Constantinopol — Sfânta Sofia",
            "country": "Turcia",
            "lat": 41.0086,
            "lng": 28.9802,
            "checked": False,
            "category": "ambele",
            "placeComment": "Bifă de pus în jurnal: cupola Sfintei Sofia, mozaicurile bizantine de aur, Biserica Chora și zidurile lui Teodosie.",
            "foodComment": "De încercat: pește proaspăt la grătar lângă Bosfor, meze cu rodie și baclava cu fistic de Antep.",
            "photoUrl": "/assets/sample-constantinopol.jpg",
            "rating": 5,
            "visitedDate": "",
            "createdAt": "2026-10-01T09:00:00Z",
            "updatedAt": "2026-10-01T09:00:00Z",
        },
        {
            "id": "pin-ierusalim",
            "title": "Cetatea Sfântă a Ierusalimului",
            "country": "Israel",
            "lat": 31.7785,
            "lng": 35.2296,
            "checked": False,
            "category": "locuri",
            "placeComment": "Pelerinaj visat: Biserica Sfântului Mormânt, Muntele Măslinilor, Grădina Ghetsimani și aleile de piatră ale Cetății Vechi.",
            "foodComment": "De gustat: lipii calde cu za'atar, humus cremos, falafel proaspăt și rodii dulci din piața veche.",
            "photoUrl": "",
            "rating": 5,
            "visitedDate": "",
            "createdAt": "2026-10-05T11:00:00Z",
            "updatedAt": "2026-10-05T11:00:00Z",
        },
    ],
    "videos": [],
    "upcomingSections": [
        {
            "id": "sec-itinerarii",
            "title": "Itinerarii & Rute de Pelerinaj",
            "status": "În Dezvoltare",
            "progress": 42,
            "summary": "Planificator cronologic pe zile, conectat direct cu bifele de pe hartă și distanțele între mănăstiri și cetăți istorice.",
            "plannedFeatures": [
                "Trasee multi-etapă desenate pe harta lumii",
                "Export PDF iluminat tip jurnal de călătorie",
                "Alocare automată pe zile și obiective bifate",
            ],
        },
        {
            "id": "sec-rugaciuni",
            "title": "Sinaxar & Rugăciuni de Călătorie",
            "status": "În Dezvoltare",
            "progress": 30,
            "summary": "Colecție digitală cu rugăciunea călătorului, acatiste, calendar ortodox al hramurilor și note personale de suflet.",
            "plannedFeatures": [
                "Rugăciune înainte de plecarea la drum",
                "Calendar cu hramurile mănăstirilor salvate",
                "Jurnal de recunoștință legat de fiecare loc",
            ],
        },
        {
            "id": "sec-gastronomie",
            "title": "Rețetar Mănăstiresc & Buget",
            "status": "În Dezvoltare",
            "progress": 24,
            "summary": "Catalog dedicat rețetelor tradiționale culese din călătorii, recomandări de taverne și evidență simplă a cheltuielilor.",
            "plannedFeatures": [
                "Colecție separată cu preparate și ingrediente",
                "Galerie filtrabilă exclusiv pe fotografii culinare",
                "Estimator de buget pe țară și categorii",
            ],
        },
    ],
}


def ensure_storage() -> None:
    """Create data directory, uploads directory, and seed database if absent."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    if not DB_PATH.exists():
        write_db(DEFAULT_DATA)


def read_db() -> dict:
    """Load persisted JSON state safely."""
    ensure_storage()
    with DB_LOCK:
        try:
            with DB_PATH.open("r", encoding="utf-8") as fh:
                data = json.load(fh)
        except (json.JSONDecodeError, OSError):
            data = json.loads(json.dumps(DEFAULT_DATA))
            write_db_unlocked(data)
    # Guarantee expected top-level keys
    for key, val in DEFAULT_DATA.items():
        if key not in data:
            data[key] = val
    return data


def write_db_unlocked(data: dict) -> None:
    """Atomically write JSON data without acquiring lock (caller holds DB_LOCK)."""
    tmp_path = DB_PATH.with_suffix(".json.tmp")
    with tmp_path.open("w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, indent=2)
    os.replace(tmp_path, DB_PATH)


def write_db(data: dict) -> None:
    """Thread-safe atomic database write."""
    with DB_LOCK:
        write_db_unlocked(data)


def extract_youtube_id(raw: str) -> str | None:
    """Extract 11-character YouTube video ID from common URL formats or plain ID."""
    if not raw:
        return None
    text = raw.strip()
    if re.fullmatch(r"[A-Za-z0-9_-]{11}", text):
        return text
    patterns = [
        r"(?:youtube\.com/watch\?(?:.*&)?v=)([A-Za-z0-9_-]{11})",
        r"(?:youtu\.be/)([A-Za-z0-9_-]{11})",
        r"(?:youtube\.com/shorts/)([A-Za-z0-9_-]{11})",
        r"(?:youtube\.com/embed/)([A-Za-z0-9_-]{11})",
        r"(?:youtube\.com/live/)([A-Za-z0-9_-]{11})",
    ]
    for pattern in patterns:
        match = re.search(pattern, text)
        if match:
            return match.group(1)
    return None


def now_iso() -> str:
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())


def sanitize_filename(name: str) -> str:
    stem = Path(name).stem
    cleaned = re.sub(r"[^A-Za-z0-9_-]+", "-", stem).strip("-")
    return cleaned[:48] or "photo"


class TravelGuideHandler(BaseHTTPRequestHandler):
    """HTTP handler serving static Byzantine UI and JSON REST endpoints."""

    server_version = "TravelGuideBogdan/1.0"

    def log_message(self, format: str, *args) -> None:
        # Keep console logs clean and readable
        print(f"[{self.log_date_time_string()}] {self.address_string()} - {format % args}")

    def send_json(self, status: int, payload: dict | list) -> None:
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)

    def read_json_body(self) -> dict | None:
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid Content-Length"})
            return None
        if length <= 0 or length > MAX_UPLOAD_BYTES + 1024 * 1024:
            self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Request body empty or too large"})
            return None
        raw = self.rfile.read(length)
        try:
            return json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Malformed JSON payload"})
            return None

    def serve_file(self, root_dir: Path, rel_path: str) -> None:
        cleaned = unquote(rel_path).lstrip("/")
        if not cleaned:
            cleaned = "index.html"
        target = (root_dir / cleaned).resolve()
        root_resolved = root_dir.resolve()
        if target != root_resolved and root_resolved not in target.parents:
            self.send_error(HTTPStatus.FORBIDDEN, "Forbidden")
            return
        if target.is_dir():
            target = target / "index.html"
        if not target.is_file():
            self.send_error(HTTPStatus.NOT_FOUND, "Not Found")
            return

        ctype, _ = mimetypes.guess_type(str(target))
        if target.suffix == ".ttf":
            ctype = "font/ttf"
        elif target.suffix == ".woff2":
            ctype = "font/woff2"
        elif target.suffix == ".svg":
            ctype = "image/svg+xml"
        elif not ctype:
            ctype = "application/octet-stream"

        data = target.read_bytes()
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        if target.suffix in {".ttf", ".woff2", ".png", ".jpg", ".jpeg", ".webp"}:
            self.send_header("Cache-Control", "public, max-age=3600")
        else:
            self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path

        if path == "/api/health":
            db = read_db()
            self.send_json(
                HTTPStatus.OK,
                {
                    "status": "ok",
                    "app": "Travel Guide Bogdan",
                    "pinsCount": len(db.get("pins", [])),
                    "videosCount": len(db.get("videos", [])),
                },
            )
            return

        if path == "/api/state":
            self.send_json(HTTPStatus.OK, read_db())
            return

        if path.startswith("/uploads/"):
            rel = path[len("/uploads/"):]
            self.serve_file(UPLOADS_DIR, rel)
            return

        self.serve_file(PUBLIC_DIR, path)

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path

        if path == "/api/upload":
            self._handle_upload()
            return

        if path == "/api/pins":
            self._handle_create_pin()
            return

        if path == "/api/videos":
            self._handle_create_video()
            return

        self.send_json(HTTPStatus.NOT_FOUND, {"error": "Endpoint not found"})

    def do_PUT(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path

        if path.startswith("/api/pins/"):
            pin_id = unquote(path[len("/api/pins/"):]).strip("/")
            self._handle_update_pin(pin_id)
            return

        if path.startswith("/api/videos/"):
            vid_id = unquote(path[len("/api/videos/"):]).strip("/")
            self._handle_update_video(vid_id)
            return

        self.send_json(HTTPStatus.NOT_FOUND, {"error": "Endpoint not found"})

    def do_DELETE(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path

        if path.startswith("/api/pins/"):
            pin_id = unquote(path[len("/api/pins/"):]).strip("/")
            self._handle_delete_pin(pin_id)
            return

        if path.startswith("/api/videos/"):
            vid_id = unquote(path[len("/api/videos/"):]).strip("/")
            self._handle_delete_video(vid_id)
            return

        self.send_json(HTTPStatus.NOT_FOUND, {"error": "Endpoint not found"})

    def _handle_upload(self) -> None:
        body = self.read_json_body()
        if body is None:
            return
        data_url = str(body.get("dataUrl", ""))
        filename = str(body.get("filename", "photo.jpg"))
        match = re.match(r"^data:(image/[a-zA-Z0-9.+-]+);base64,(.+)$", data_url, re.DOTALL)
        if not match:
            self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Format imagine invalid (așteptat data:image/...;base64)"})
            return

        mime = match.group(1).lower()
        ext = ALLOWED_IMAGE_EXTS.get(mime)
        if not ext:
            self.send_json(HTTPStatus.BAD_REQUEST, {"error": f"Tip imagine neacceptat: {mime}"})
            return

        try:
            binary = base64.b64decode(match.group(2), validate=True)
        except Exception:
            self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Conținut base64 corupt"})
            return

        if len(binary) > MAX_UPLOAD_BYTES:
            self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Imaginea depășește limita de 12 MB"})
            return

        ensure_storage()
        safe_name = f"{sanitize_filename(filename)}-{uuid.uuid4().hex[:8]}{ext}"
        dest = UPLOADS_DIR / safe_name
        dest.write_bytes(binary)
        self.send_json(HTTPStatus.CREATED, {"url": f"/uploads/{safe_name}"})

    def _handle_create_pin(self) -> None:
        body = self.read_json_body()
        if body is None:
            return
        title = str(body.get("title", "")).strip()
        if not title:
            self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Titlul locului este obligatoriu"})
            return
        try:
            lat = float(body.get("lat"))
            lng = float(body.get("lng"))
        except (TypeError, ValueError):
            self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Coordonatele lat/lng trebuie să fie numerice"})
            return
        if not (-85.05 <= lat <= 85.05 and -180.0 <= lng <= 180.0):
            self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Coordonatele sunt în afara hărții"})
            return

        now = now_iso()
        pin = {
            "id": f"pin-{uuid.uuid4().hex[:10]}",
            "title": title[:140],
            "country": str(body.get("country", "")).strip()[:80],
            "lat": round(lat, 6),
            "lng": round(lng, 6),
            "checked": bool(body.get("checked", True)),
            "category": str(body.get("category", "ambele")) if body.get("category") in {"locuri", "mancare", "ambele", "pelerinaj"} else "ambele",
            "placeComment": str(body.get("placeComment", "")).strip()[:3000],
            "foodComment": str(body.get("foodComment", "")).strip()[:3000],
            "photoUrl": str(body.get("photoUrl", "")).strip()[:500],
            "rating": max(1, min(5, int(body.get("rating", 5) or 5))),
            "visitedDate": str(body.get("visitedDate", "")).strip()[:20],
            "createdAt": now,
            "updatedAt": now,
        }
        with DB_LOCK:
            db = self._read_unlocked()
            db["pins"].insert(0, pin)
            write_db_unlocked(db)
        self.send_json(HTTPStatus.CREATED, pin)

    def _handle_update_pin(self, pin_id: str) -> None:
        body = self.read_json_body()
        if body is None:
            return
        with DB_LOCK:
            db = self._read_unlocked()
            target = next((p for p in db["pins"] if p["id"] == pin_id), None)
            if not target:
                self.send_json(HTTPStatus.NOT_FOUND, {"error": "Bifa nu a fost găsită"})
                return

            if "title" in body:
                t = str(body["title"]).strip()
                if not t:
                    self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Titlul nu poate fi gol"})
                    return
                target["title"] = t[:140]
            if "country" in body:
                target["country"] = str(body["country"]).strip()[:80]
            if "lat" in body and "lng" in body:
                try:
                    lat = float(body["lat"])
                    lng = float(body["lng"])
                    if -85.05 <= lat <= 85.05 and -180.0 <= lng <= 180.0:
                        target["lat"] = round(lat, 6)
                        target["lng"] = round(lng, 6)
                except (TypeError, ValueError):
                    pass
            if "checked" in body:
                target["checked"] = bool(body["checked"])
            if "category" in body and body["category"] in {"locuri", "mancare", "ambele", "pelerinaj"}:
                target["category"] = body["category"]
            if "placeComment" in body:
                target["placeComment"] = str(body["placeComment"]).strip()[:3000]
            if "foodComment" in body:
                target["foodComment"] = str(body["foodComment"]).strip()[:3000]
            if "photoUrl" in body:
                target["photoUrl"] = str(body["photoUrl"]).strip()[:500]
            if "rating" in body:
                try:
                    target["rating"] = max(1, min(5, int(body["rating"])))
                except (TypeError, ValueError):
                    pass
            if "visitedDate" in body:
                target["visitedDate"] = str(body["visitedDate"]).strip()[:20]
            target["updatedAt"] = now_iso()
            write_db_unlocked(db)
        self.send_json(HTTPStatus.OK, target)

    def _handle_delete_pin(self, pin_id: str) -> None:
        removed_photo = ""
        with DB_LOCK:
            db = self._read_unlocked()
            idx = next((i for i, p in enumerate(db["pins"]) if p["id"] == pin_id), None)
            if idx is None:
                self.send_json(HTTPStatus.NOT_FOUND, {"error": "Bifa nu a fost găsită"})
                return
            removed = db["pins"].pop(idx)
            removed_photo = removed.get("photoUrl", "")
            still_used = any(p.get("photoUrl") == removed_photo for p in db["pins"])
            write_db_unlocked(db)

        if removed_photo.startswith("/uploads/") and not still_used:
            fname = Path(removed_photo).name
            fpath = (UPLOADS_DIR / fname).resolve()
            if UPLOADS_DIR.resolve() in fpath.parents and fpath.is_file():
                try:
                    fpath.unlink()
                except OSError:
                    pass
        self.send_json(HTTPStatus.OK, {"deleted": pin_id})

    def _handle_create_video(self) -> None:
        body = self.read_json_body()
        if body is None:
            return
        raw_url = str(body.get("url", "")).strip()
        video_id = extract_youtube_id(raw_url)
        if not video_id:
            self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Link YouTube invalid. Folosește un link youtube.com, youtu.be sau ID video."})
            return
        title = str(body.get("title", "")).strip() or f"Clip călătorie ({video_id})"
        video = {
            "id": f"vid-{uuid.uuid4().hex[:10]}",
            "title": title[:160],
            "url": raw_url or f"https://www.youtube.com/watch?v={video_id}",
            "videoId": video_id,
            "category": str(body.get("category", "Locuri")).strip()[:50] or "Locuri",
            "locationName": str(body.get("locationName", "")).strip()[:100],
            "notes": str(body.get("notes", "")).strip()[:1200],
            "watched": bool(body.get("watched", False)),
            "createdAt": now_iso(),
        }
        with DB_LOCK:
            db = self._read_unlocked()
            db["videos"].insert(0, video)
            write_db_unlocked(db)
        self.send_json(HTTPStatus.CREATED, video)

    def _handle_update_video(self, vid_id: str) -> None:
        body = self.read_json_body()
        if body is None:
            return
        with DB_LOCK:
            db = self._read_unlocked()
            target = next((v for v in db["videos"] if v["id"] == vid_id), None)
            if not target:
                self.send_json(HTTPStatus.NOT_FOUND, {"error": "Clipul nu a fost găsit"})
                return
            for field, limit in [("title", 160), ("category", 50), ("locationName", 100), ("notes", 1200)]:
                if field in body:
                    target[field] = str(body[field]).strip()[:limit]
            if "watched" in body:
                target["watched"] = bool(body["watched"])
            write_db_unlocked(db)
        self.send_json(HTTPStatus.OK, target)

    def _handle_delete_video(self, vid_id: str) -> None:
        with DB_LOCK:
            db = self._read_unlocked()
            idx = next((i for i, v in enumerate(db["videos"]) if v["id"] == vid_id), None)
            if idx is None:
                self.send_json(HTTPStatus.NOT_FOUND, {"error": "Clipul nu a fost găsit"})
                return
            db["videos"].pop(idx)
            write_db_unlocked(db)
        self.send_json(HTTPStatus.OK, {"deleted": vid_id})

    @staticmethod
    def _read_unlocked() -> dict:
        ensure_storage()
        try:
            with DB_PATH.open("r", encoding="utf-8") as fh:
                data = json.load(fh)
        except (json.JSONDecodeError, OSError):
            data = json.loads(json.dumps(DEFAULT_DATA))
            write_db_unlocked(data)
        for key, val in DEFAULT_DATA.items():
            if key not in data:
                data[key] = val
        return data


def main() -> None:
    parser = argparse.ArgumentParser(description="Travel Guide Bogdan server")
    parser.add_argument("--host", default=os.environ.get("HOST", "127.0.0.1"))
    parser.add_argument("--port", type=int, default=int(os.environ.get("PORT", "8742")))
    args = parser.parse_args()

    ensure_storage()
    server = ThreadingHTTPServer((args.host, args.port), TravelGuideHandler)
    print(f"Travel Guide Bogdan pornit la http://{args.host}:{args.port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nOprire server...")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()

