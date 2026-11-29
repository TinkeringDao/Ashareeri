"""Public-seam tests for one-time seeded zero-storage POI photo resolution."""

from __future__ import annotations

import json
import pathlib
import sys
import tempfile
import unittest

REPO_SCRIPTS = pathlib.Path(__file__).resolve().parent
if str(REPO_SCRIPTS) not in sys.path:
    sys.path.insert(0, str(REPO_SCRIPTS))

import sync_phase1_data  # noqa: E402


class TestZeroStoragePoiPhotos(unittest.TestCase):
    def test_filters_svg_emblems_seals_maps_and_non_free_licenses(self) -> None:
        self.assertTrue(sync_phase1_data.is_usable_commons_photo_filename("Cochin_International_Airport_2025.jpg"))
        self.assertFalse(sync_phase1_data.is_usable_commons_photo_filename("University_of_Kerala_Emblem.svg"))
        self.assertFalse(sync_phase1_data.is_usable_commons_photo_filename("Kerala_district_locator_map.png"))
        self.assertFalse(sync_phase1_data.is_usable_commons_photo_filename("Coat_of_arms_of_India.png"))

        valid = sync_phase1_data.sanitize_wikimedia_photo_entry(
            thumb_url="https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3c/CIAL.jpg/640px-CIAL.jpg?utm_source=en.wikipedia.org",
            page_url="https://commons.wikimedia.org/wiki/File:CIAL.jpg",
            raw_artist='<a href="https://commons.wikimedia.org/wiki/User:Test">Ramesh (+91 9876543210)</a>',
            raw_license="CC BY-SA 4.0",
        )
        self.assertIsNotNone(valid)
        assert valid is not None
        self.assertNotIn("utm_source", valid["image_url"])
        self.assertNotIn("<a", valid["author"])
        self.assertNotIn("9876543210", valid["author"])
        self.assertEqual(valid["license"], "CC BY-SA 4.0")

        non_free = sync_phase1_data.sanitize_wikimedia_photo_entry(
            thumb_url="https://upload.wikimedia.org/wikipedia/en/fairuse.jpg",
            page_url="https://en.wikipedia.org/wiki/File:Fairuse.jpg",
            raw_artist="Unknown",
            raw_license="Fair use",
        )
        self.assertIsNone(non_free)

        flickr_digits = sync_phase1_data.sanitize_wikimedia_photo_entry(
            thumb_url="https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Jetty_(8023920640).jpg/640px-Jetty.jpg",
            page_url="https://commons.wikimedia.org/wiki/File:Jetty_(8023920640).jpg",
            raw_artist="Photographer",
            raw_license="CC BY 2.0",
        )
        self.assertIsNone(flickr_digits)

    def test_sync_poi_photos_uses_one_time_seed_with_zero_network_calls(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = pathlib.Path(tmp)
            seed_file = tmp_path / "poi-photos-seed.json"
            out_dir = tmp_path / "out"
            out_dir.mkdir()
            seed_payload = {
                "air-cok": {
                    "image_url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3c/CIAL.jpg/640px-CIAL.jpg",
                    "page_url": "https://commons.wikimedia.org/wiki/File:CIAL.jpg",
                    "author": "Wikimedia Contributor",
                    "license": "CC BY-SA 4.0",
                    "source": "wikimedia",
                }
            }
            seed_file.write_text(json.dumps(seed_payload), encoding="utf-8")

            calls: list[str] = []

            def forbid_network(url: str, *args: object, **kwargs: object) -> bytes:
                calls.append(url)
                raise AssertionError(f"Unexpected network call for already-seeded POI: {url}")

            count = sync_phase1_data.sync_poi_photos(
                out_dir=out_dir,
                seed_path=seed_file,
                target_pois=[("air-cok", "Cochin International Airport", 10.152, 76.4019)],
                http_get_fn=forbid_network,
            )
            self.assertEqual(count, 1)
            self.assertEqual(calls, [])
            written = json.loads((out_dir / "poi-photos.json").read_text(encoding="utf-8"))
            self.assertIn("air-cok", written)
            self.assertEqual(written["air-cok"]["license"], "CC BY-SA 4.0")


if __name__ == "__main__":
    unittest.main()
