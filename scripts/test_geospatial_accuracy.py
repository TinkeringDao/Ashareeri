import unittest
from pathlib import Path
import sys

SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from sync_phase1_data import KeralaGeospatialIndex, classify_kiifb_sector, pt_in_ring  # noqa: E402


def _rect_ring(x0: float, y0: float, x1: float, y1: float) -> list[list[float]]:
    return [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]


class KeralaGeospatialAccuracyTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        # Synthetic two-lobe Kerala-like test fixture with a Valparai-style eastern notch
        # State polygon covers Kozhikode (75.7..76.1, 11.1..11.7), Kasaragod (74.9..75.2, 12.3..12.7),
        # Kollam (76.5..77.0, 8.8..9.1), Idukki (76.7..77.2, 9.5..10.3), and TVM (76.8..77.2, 8.32..8.8),
        # with an eastern notch at (76.92, 10.44) representing Valparai (outside Kerala).
        state_ring = [
            [74.90, 12.75],
            [75.30, 12.75],
            [76.15, 11.75],
            [76.15, 11.10],
            [76.85, 10.55],
            [76.85, 10.36],
            # Valparai concavity: border steps west/south before rising east to Chinnar (77.22, 10.34)
            [76.75, 10.35],
            [77.00, 10.34],
            [77.25, 10.34],
            [77.25, 9.45],
            [77.20, 8.32],
            [76.80, 8.32],
            [76.50, 8.80],
            [75.70, 11.10],
            [74.90, 12.30],
            [74.90, 12.75],
        ]
        lsgi_feats = [
            {
                "type": "Feature",
                "properties": {"id": "G11001", "name": "Chakkittapara", "district": "Kozhikode", "lon": 75.89, "lat": 11.52},
                "geometry": {"type": "Polygon", "coordinates": [_rect_ring(75.75, 11.40, 76.05, 11.65)]},
            },
            {
                "type": "Feature",
                "properties": {"id": "M11001", "name": "Ramanattukara", "district": "Kozhikode", "lon": 75.86, "lat": 11.18},
                "geometry": {"type": "Polygon", "coordinates": [_rect_ring(75.75, 11.12, 75.98, 11.30)]},
            },
            {
                "type": "Feature",
                "properties": {"id": "G14001", "name": "Chemmanad", "district": "Kasaragod", "lon": 75.02, "lat": 12.48},
                "geometry": {"type": "Polygon", "coordinates": [_rect_ring(74.92, 12.35, 75.18, 12.65)]},
            },
            {
                "type": "Feature",
                "properties": {"id": "C02001", "name": "Kollam", "district": "Kollam", "lon": 76.60, "lat": 8.89},
                "geometry": {"type": "Polygon", "coordinates": [_rect_ring(76.52, 8.82, 76.95, 9.08)]},
            },
            {
                "type": "Feature",
                "properties": {"id": "G06001", "name": "Muttom", "district": "Idukki", "lon": 76.74, "lat": 9.85},
                "geometry": {"type": "Polygon", "coordinates": [_rect_ring(76.70, 9.50, 77.22, 10.32)]},
            },
            {
                "type": "Feature",
                "properties": {"id": "G01001", "name": "Parassala", "district": "Thiruvananthapuram", "lon": 77.14, "lat": 8.35},
                "geometry": {"type": "Polygon", "coordinates": [_rect_ring(76.82, 8.33, 77.18, 8.75)]},
            },
        ]
        ward_rows = [
            {"id": "G14001-W1", "w": "1", "n": "Chemmanad Town", "ml": "", "l": "Chemmanad", "t": "GP", "d": "Kasaragod", "c": "G14001", "x": 75.021, "y": 12.481},
            {"id": "C02001-W20", "w": "20", "n": "Pallimukku", "ml": "", "l": "Kollam", "t": "Corp", "d": "Kollam", "c": "C02001", "x": 76.618, "y": 8.876},
        ]
        taluk_rows = [
            {"id": "taluk-kasaragod", "name": "Kasaragod", "district": "Kasaragod", "lon": 75.00, "lat": 12.50},
            {"id": "taluk-kollam", "name": "Kollam", "district": "Kollam", "lon": 76.60, "lat": 8.89},
        ]
        cls.geo = KeralaGeospatialIndex.from_records(
            state_rings=[state_ring],
            lsgi_feats=lsgi_feats,
            ward_rows=ward_rows,
            taluk_rows=taluk_rows,
        )
        cls.state_ring = state_ring

    def test_repairs_gsi_plus_one_degree_longitude_typo_for_thalayad(self) -> None:
        # GSI-KER/KOZ/49M14/2025/06 "26th mile Thalayad 1" had 76.89536 (Ooty/Nilgiris TN) instead of 75.89536
        fixed = self.geo.reconcile_point(
            lon=76.89536,
            lat=11.51528,
            declared_district="Kozhikode",
            text_hint="26th mile Thalayad 1 Talayad Kakkayam Road",
            allow_coastal=False,
            allow_gazetteer_relocate=False,
        )
        self.assertIsNotNone(fixed)
        assert fixed is not None
        lon, lat, dist = fixed
        self.assertAlmostEqual(lon, 75.89536, places=4)
        self.assertAlmostEqual(lat, 11.51528, places=4)
        self.assertEqual(dist, "Kozhikode")
        self.assertTrue(self.geo.is_in_kerala(lon, lat))

    def test_rejects_unrepairable_out_of_border_point_in_neighboring_state(self) -> None:
        # Point deep in Coimbatore / Tiruppur (77.35E, 11.10N) where +/-1 deg does not match Palakkad
        res = self.geo.reconcile_point(
            lon=77.45,
            lat=11.10,
            declared_district="Idukki",
            text_hint="Unknown external hill",
            allow_coastal=False,
            allow_gazetteer_relocate=False,
        )
        self.assertIsNone(res)

    def test_reconciles_kiifb_hq_district_and_corrupted_cross_district_coordinates(self) -> None:
        # Case 1: Accurate coordinate in Ramanattukara (Kozhikode), wrong SPV HQ district ("Thiruvananthapuram")
        c1 = self.geo.reconcile_point(
            lon=75.86,
            lat=11.18,
            declared_district="Thiruvananthapuram",
            text_hint="WORK NEAR HOME FACILITY AT KINFRA PARK, RAMANATTUKARA, KOZHIKODE",
            allow_coastal=False,
            allow_gazetteer_relocate=True,
            entity_id="PEA001-01-01",
        )
        self.assertIsNotNone(c1)
        assert c1 is not None
        self.assertEqual(c1[2], "Kozhikode")
        self.assertAlmostEqual(c1[0], 75.86, places=2)

        # Case 2: Genuine Kasaragod/Chemmanad project given Kollam placeholder coordinates (76.67, 8.95)
        c2 = self.geo.reconcile_point(
            lon=76.67023,
            lat=8.95613,
            declared_district="Kasaragod",
            text_hint="WSS to Kasargod Municipality and Chemmanad Panchayath - Phase I",
            allow_coastal=False,
            allow_gazetteer_relocate=True,
            entity_id="WRD002-05-06",
        )
        self.assertIsNotNone(c2)
        assert c2 is not None
        self.assertEqual(c2[2], "Kasaragod")
        self.assertEqual(self.geo.locate_lsgi_district(c2[0], c2[1])[0], "Kasaragod")

    def test_western_ghats_belts_stay_strictly_inside_state_border_and_skip_valparai_notch(self) -> None:
        belts = self.geo.build_western_ghats_belts()
        self.assertGreaterEqual(len(belts), 2)
        for bid, _bname, coords in belts:
            ring = coords[0]
            for lon, lat in ring:
                self.assertTrue(
                    pt_in_ring(lon, lat, self.state_ring),
                    f"Belt {bid} vertex ({lon}, {lat}) fell outside Kerala state ring",
                )
            # Valparai notch (76.92, 10.44) must never lie inside any Kerala forest belt
            self.assertFalse(pt_in_ring(76.92, 10.44, ring))

    def test_kiifb_sector_classifier_prevents_water_icon_on_electrical_and_sports_works(self) -> None:
        # 'OH portion' under Power Dept previously matched substring 'port' -> 'water'!
        self.assertEqual(
            classify_kiifb_sector("Power Department", "Kochi Lines Package OH portion", "KSEB", "POW002-02-3"),
            "power",
        )
        # Coastal school electrification under Fisheries Dept must map to 'power', never 'water'
        self.assertEqual(
            classify_kiifb_sector("Fisheries Department", "GLPS Varkala - Electrification Works", "", "FSH002-01"),
            "power",
        )
        # 'Sports & Youth Affairs' previously matched substring 'port' -> 'water'!
        self.assertEqual(
            classify_kiifb_sector(
                "Sports & Youth Affairs Department",
                "Construction of Municipal Stadium - Civil & Electrical",
                "",
                "SYA001-01",
            ),
            "infra",
        )
        # 'Malabar' previously matched substring 'lab' -> 'school'!
        self.assertEqual(
            classify_kiifb_sector("Water Resources Department", "Malabar Irrigation Canal Renovation", "KWA", "WRD010"),
            "water",
        )
        # Genuine fishing harbour maps to 'coastal' (port/anchor icon)
        self.assertEqual(
            classify_kiifb_sector("Fisheries Department", "Modernisation of Puthiyappa Fishing Harbour", "", "FSH010"),
            "coastal",
        )
        # Government Medical College maps to 'hospital', not 'school'
        self.assertEqual(
            classify_kiifb_sector(
                "Health & Family Welfare Department",
                "Development of Government Medical College, Konni",
                "",
                "HFW012",
            ),
            "hospital",
        )
        # KWA 'transmission main' and junction-landmark pipelines stay 'water' (not 'power' or 'hospital')
        self.assertEqual(
            classify_kiifb_sector("Water Resources Department", "TWSS Rehabilitation of Transmission Main", "KWA", "WRD004-02-9"),
            "water",
        )
        self.assertEqual(
            classify_kiifb_sector("Water Resources Department", "Pipeline from Observatory to Ayurveda College Jn", "KWA", "WRD004-02-10"),
            "water",
        )
        # Tourism heritage work executed by KIIDC (Irrigation Corp) maps to 'infra', not 'water'
        self.assertEqual(
            classify_kiifb_sector("Tourism Department", "Thalassery Heritage - Makreri Temple", "KIIDC", "TSM005-01-8"),
            "infra",
        )
        # Forest 'SOLAR POWER FENCE' maps to 'forest' (not 'power'), and PWD 'Neyyar Dam Road' maps to 'road'
        self.assertEqual(
            classify_kiifb_sector("Forest & Wild Life Department", "Construction of SOLAR POWER FENCE Phase II", "KFD", "FOR001-01-3"),
            "forest",
        )
        self.assertEqual(
            classify_kiifb_sector("Public Works Department", "Neyyar Dam Road - BC Overlay", "KRFB", "PWD015-14"),
            "road",
        )


if __name__ == "__main__":
    unittest.main()
