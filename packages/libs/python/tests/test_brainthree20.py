from __future__ import annotations

import unittest
from pathlib import Path

from brainthree import default_brainthree20_path, load_brainthree20


class Brainthree20Test(unittest.TestCase):
    def test_packaged_model_is_discovered(self):
        path = default_brainthree20_path()
        self.assertEqual(path.name, "brainthree20.glb")
        self.assertIn("src/brainthree/assets/models", path.as_posix())

    def test_packaged_model_matches_source_artifact(self):
        repo = Path(__file__).resolve().parents[4]
        source = repo / "packages" / "models" / "atlases" / "brainthree20.glb"
        if not source.is_file():
            self.skipTest("monorepo source artifact is unavailable")
        self.assertEqual(default_brainthree20_path().read_bytes(), source.read_bytes())

    def test_loads_embedded_metadata(self):
        atlas = load_brainthree20()
        self.assertEqual(atlas.id, "brainthree20")
        self.assertEqual(atlas.metadata["version"], "0.0.1")
        self.assertEqual(len(atlas.regions), 20)
        self.assertIn("L_frontal_pole", atlas.region_names)
        self.assertIn("R_medial_cortical", atlas.region_names)
        self.assertEqual(atlas.metadata["coordinateUnits"], "meters")
        self.assertEqual(atlas.metadata["suggestedNeuroimagingScale"], 1000.0)

    def test_loads_both_hemisphere_meshes_and_labels(self):
        atlas = load_brainthree20()
        self.assertEqual(set(atlas.hemispheres), {"L", "R"})
        for hemisphere, mesh in atlas.hemispheres.items():
            self.assertEqual(len(mesh.positions), mesh.vertex_count * 3)
            self.assertEqual(len(mesh.faces), mesh.face_count * 3)
            self.assertEqual(len(mesh.labels), mesh.vertex_count)
            self.assertGreater(mesh.vertex_count, 1000)
            self.assertGreater(mesh.face_count, 1000)
            self.assertLess(max(mesh.faces), mesh.vertex_count)
            expected = range(1, 11) if hemisphere == "L" else range(11, 21)
            self.assertTrue(set(mesh.labels).issubset(expected))

    def test_anatomical_coordinates_are_millimetre_scale(self):
        atlas = load_brainthree20(coordinate_system="anatomical-mm")
        left = atlas.hemispheres["L"]
        xs = left.positions[0::3]
        ys = left.positions[1::3]
        zs = left.positions[2::3]
        self.assertLess(min(xs), -50.0)
        self.assertGreater(max(xs), -7.0)
        self.assertLess(min(ys), -80.0)
        self.assertGreater(max(ys), 60.0)
        self.assertLess(min(zs), -40.0)
        self.assertGreater(max(zs), 55.0)

    def test_raw_gltf_coordinates_are_metre_scale(self):
        atlas = load_brainthree20(coordinate_system="gltf")
        left = atlas.hemispheres["L"]
        xs = left.positions[0::3]
        ys = left.positions[1::3]
        self.assertLess(min(xs), -0.05)
        self.assertGreater(max(xs), -0.007)
        self.assertGreater(max(ys), 0.05)


if __name__ == "__main__":
    unittest.main()
