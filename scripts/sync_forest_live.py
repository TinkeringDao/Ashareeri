"""Live Kerala Forest data sync helpers (NASA FIRMS 7d thermal hotspots & TIMBER BRAP 2026 analytics)."""

from __future__ import annotations

import csv
import datetime as dt
import io
import json
import pathlib
import re
from typing import Any, Callable


def nearest_kerala_district(lat: float, lon: float, districts: list[dict[str, Any]]) -> str:
    best_name = "Kerala"
    best_d2 = 1e9
    for d in districts:
        dlat = lat - float(d["lat"])
        dlon = lon - float(d["lon"])
        d2 = dlat * dlat + dlon * dlon
        if d2 < best_d2:
            best_d2 = d2
            best_name = str(d["name"])
    return best_name


def sync_forest_fires(
    *,
    out_dir: pathlib.Path,
    districts: list[dict[str, Any]],
    http_get_fn: Callable[..., bytes],
    geo_idx: Any = None,
) -> int:
    """Fetch NASA FIRMS zero-key 7-day South Asia VIIRS (375m) & MODIS active thermal
    hotspot CSVs, clip to Kerala + Western Ghats fringe, and write forest-fires.geojson.
    """
    out_path = out_dir / "forest-fires.geojson"
    feeds = [
        ("NOAA-20 VIIRS 375m", "https://firms.modaps.eosdis.nasa.gov/data/active_fire/noaa-20-viirs-c2/csv/J1_VIIRS_C2_South_Asia_7d.csv"),
        ("NOAA-21 VIIRS 375m", "https://firms.modaps.eosdis.nasa.gov/data/active_fire/noaa-21-viirs-c2/csv/J2_VIIRS_C2_South_Asia_7d.csv"),
        ("MODIS C6.1 1km", "https://firms.modaps.eosdis.nasa.gov/data/active_fire/modis-c6.1/csv/MODIS_C6_1_South_Asia_7d.csv"),
    ]
    seen: set[str] = set()
    features: list[dict[str, Any]] = []
    fetched_ok = 0

    for sensor_label, url in feeds:
        try:
            raw = http_get_fn(url, timeout=20)
            rows = list(csv.DictReader(io.StringIO(raw.decode("utf-8", errors="replace"))))
            fetched_ok += 1
        except Exception as exc:
            print(f"[forest_fires] {sensor_label} skipped: {exc}")
            continue

        for row in rows:
            try:
                lat = float(row["latitude"])
                lon = float(row["longitude"])
            except (KeyError, TypeError, ValueError):
                continue
            if not (8.15 <= lat <= 12.85 and 74.8 <= lon <= 77.45):
                continue
            if geo_idx is not None and not geo_idx.is_in_kerala(lon, lat):
                continue
            acq_date = str(row.get("acq_date") or "").strip()
            acq_time = str(row.get("acq_time") or "").strip().zfill(4)
            dedupe_key = f"{round(lat, 3)}:{round(lon, 3)}:{acq_date}"
            if dedupe_key in seen:
                continue
            seen.add(dedupe_key)
            try:
                frp = round(float(row.get("frp") or 0.0), 2)
            except ValueError:
                frp = 0.0
            try:
                bright = round(float(row.get("bright_ti4") or row.get("brightness") or 0.0), 1)
            except ValueError:
                bright = 0.0
            conf_raw = str(row.get("confidence") or "nominal").strip().lower()
            if conf_raw in ("h", "high") or (conf_raw.isdigit() and int(conf_raw) >= 80):
                confidence = "high"
            elif conf_raw in ("l", "low") or (conf_raw.isdigit() and int(conf_raw) < 40):
                confidence = "low"
            else:
                confidence = "nominal"
            daynight = "Day" if str(row.get("daynight") or "D").upper() == "D" else "Night"
            district: str | None = None
            if geo_idx is not None and hasattr(geo_idx, "locate_lsgi_district"):
                district, _ = geo_idx.locate_lsgi_district(lon, lat)
            if not district:
                district = nearest_kerala_district(lat, lon, districts)
            fid = f"fire-{acq_date}-{acq_time}-{len(features) + 1}"
            features.append(
                {
                    "type": "Feature",
                    "geometry": {"type": "Point", "coordinates": [round(lon, 4), round(lat, 4)]},
                    "properties": {
                        "id": fid,
                        "sensor": sensor_label,
                        "satellite": str(row.get("satellite") or "").strip() or sensor_label,
                        "acq_date": acq_date,
                        "acq_time_utc": f"{acq_time[:2]}:{acq_time[2:]} UTC" if len(acq_time) == 4 else acq_time,
                        "frp_mw": frp,
                        "brightness_k": bright,
                        "confidence": confidence,
                        "daynight": daynight,
                        "district": district,
                        "source_url": "https://fire.forest.kerala.gov.in/",
                    },
                }
            )

    if fetched_ok == 0 and out_path.exists():
        try:
            prev = json.loads(out_path.read_text(encoding="utf-8"))
            return len(prev.get("features", []))
        except Exception:
            pass

    features.sort(
        key=lambda f: (str(f["properties"]["acq_date"]), float(f["properties"]["frp_mw"])),
        reverse=True,
    )
    features = features[:250]
    fc = {
        "type": "FeatureCollection",
        "generatedAt": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "source": "NASA FIRMS VIIRS 375m & MODIS Active Fire (7-Day South Asia)",
        "features": features,
    }
    out_path.write_text(json.dumps(fc, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
    print(f"[forest_fires] Synced {len(features)} NASA FIRMS thermal hotspots in Kerala corridor")
    return len(features)


def parse_timber_analytics_html(html: str) -> dict[str, Any] | None:
    """Parse live BRAP 2026 public application counts from timber.forest.kerala.gov.in."""
    body = re.sub(r"<style[^>]*>.*?</style>", "", html, flags=re.S | re.I)
    body = re.sub(r"<script[^>]*>.*?</script>", "", body, flags=re.S | re.I)
    text = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", body)).strip()

    ts_m = re.search(r"Last updated:\s*([0-9]{2}-[0-9]{2}-[0-9]{4}\s+[0-9]{2}:[0-9]{2}:[0-9]{2})", text)
    last_updated = ts_m.group(1) if ts_m else ""

    def parse_service(pattern: str) -> dict[str, int] | None:
        m = re.search(
            pattern
            + r".*?(\d[\d,]*)\s+Applications received\s+(\d[\d,]*)\s+Approved\s+(\d[\d,]*)\s+Pending\s+(\d[\d,]*)\s+Rej",
            text,
            re.I,
        )
        if not m:
            return None
        return {
            "received": int(m.group(1).replace(",", "")),
            "approved": int(m.group(2).replace(",", "")),
            "pending": int(m.group(3).replace(",", "")),
            "rejected": int(m.group(4).replace(",", "")),
        }

    cutting = parse_service(r"Tree Felling Permit\s*\(Cutting Permit\)")
    transit = parse_service(r"Tree Transit Permission\s*\(Transit Pass\)")
    noc = parse_service(r"NOC for Land")
    sandalwood = parse_service(r"Sandalwood Cutting Permit")
    if not cutting and not transit:
        return None
    return {
        "lastUpdatedIst": last_updated,
        "services": {
            "cuttingPermit": {**(cutting or {"received": 0, "approved": 0, "pending": 0, "rejected": 0}), "rtsDays": 20, "feeInr": 0},
            "transitPass": {**(transit or {"received": 0, "approved": 0, "pending": 0, "rejected": 0}), "rtsDays": None, "feeInr": 0},
            "nocLand": {**(noc or {"received": 0, "approved": 0, "pending": 0, "rejected": 0}), "rtsDays": None, "feeInr": 0},
            "sandalwood": {**(sandalwood or {"received": 0, "approved": 0, "pending": 0, "rejected": 0}), "rtsDays": None, "feeInr": 0},
        },
    }


def sync_forest_telemetry(
    *,
    out_dir: pathlib.Path,
    http_get_fn: Callable[..., bytes],
) -> int:
    """Sync live Kerala Forest Dept. TIMBER BRAP 2026 analytics with last-good fallback."""
    out_path = out_dir / "forest-telemetry.json"
    timber_url = "https://timber.forest.kerala.gov.in/app/user_analytics/"
    parsed: dict[str, Any] | None = None
    mode = "live"

    try:
        raw = http_get_fn(timber_url, timeout=18)
        parsed = parse_timber_analytics_html(raw.decode("utf-8", errors="replace"))
    except Exception as exc:
        print(f"[forest_telemetry] TIMBER portal skipped: {exc}")

    if parsed is None:
        if out_path.exists():
            try:
                prev = json.loads(out_path.read_text(encoding="utf-8"))
                return int(prev.get("timber", {}).get("services", {}).get("cuttingPermit", {}).get("received", 1))
            except Exception:
                pass
        mode = "snapshot_fallback"
        parsed = {
            "lastUpdatedIst": "",
            "services": {
                "cuttingPermit": {"received": 1801, "approved": 1212, "pending": 326, "rejected": 263, "rtsDays": 20, "feeInr": 0},
                "transitPass": {"received": 727, "approved": 531, "pending": 133, "rejected": 63, "rtsDays": None, "feeInr": 0},
                "nocLand": {"received": 6, "approved": 0, "pending": 6, "rejected": 0, "rtsDays": None, "feeInr": 0},
                "sandalwood": {"received": 0, "approved": 0, "pending": 0, "rejected": 0, "rtsDays": None, "feeInr": 0},
            },
        }

    payload = {
        "version": 1,
        "syncedAt": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "mode": mode,
        "divisionsCount": 36,
        "helplineTollFree": "1800-425-4733",
        "firewatchUrl": "https://fire.forest.kerala.gov.in/",
        "timberPortalUrl": timber_url,
        "ecotourismAppUrl": "https://play.google.com/store/apps/details?id=com.sfda.kerala_forest_ecotourism",
        "timber": parsed,
    }
    out_path.write_text(json.dumps(payload, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
    rec_total = sum(int(v.get("received", 0)) for v in parsed["services"].values())
    print(f"[forest_telemetry] Synced TIMBER BRAP 2026 analytics ({mode}, total_apps={rec_total})")
    return rec_total


FAST_BUNDLE_SOURCES: list[tuple[str, str]] = [
    ("kerala-mask", "kerala-mask.geojson"),
    ("kerala-border", "kerala-border.geojson"),
    ("taluks", "taluks.geojson"),
    ("nhai-highways", "nhai-highways.geojson"),
    ("dams", "dams.geojson"),
    ("universities", "universities.geojson"),
    ("festivals", "festivals.geojson"),
    ("ecology", "ecology.geojson"),
    ("forests", "forests-kerala.geojson"),
    ("forest-fires", "forest-fires.geojson"),
    ("seamarks-kerala", "seamarks-kerala.geojson"),
    ("public-industry", "public-industry.geojson"),
    ("ksrtc", "ksrtc-hubs.geojson"),
    ("maritime", "maritime.geojson"),
    ("airports", "airports.geojson"),
    ("landslides", "landslides.geojson"),
    ("ai-cameras", "ai-cameras.geojson"),
]


def write_civic_fast_bundle(*, out_dir: pathlib.Path) -> int:
    """Pack the 17 small boot GeoJSON layers into a single brotli-friendly JSON
    (`civic-fast-bundle.json`) to eliminate 16 parallel HTTP/2 round-trips on initial
    map boot while keeping every individual .geojson file intact.
    """
    bundle: dict[str, Any] = {}
    for source_id, filename in FAST_BUNDLE_SOURCES:
        p = out_dir / filename
        if not p.exists():
            continue
        try:
            bundle[source_id] = json.loads(p.read_text(encoding="utf-8"))
        except Exception:
            continue
    out_path = out_dir / "civic-fast-bundle.json"
    out_path.write_text(json.dumps(bundle, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
    print(f"[civic_fast_bundle] Packed {len(bundle)} boot layers ({out_path.stat().st_size // 1024} KB raw)")
    return len(bundle)
