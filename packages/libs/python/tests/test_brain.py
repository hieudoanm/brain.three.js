from __future__ import annotations

import unittest
from pathlib import Path

from brainthree import default_brain_path, load_brain


class BrainTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.atlas = load_brain()

    def test_packaged_model_is_discovered(self):
        path = default_brain_path()
        self.assertEqual(path.name, "brain.glb")
        self.assertIn("src/brainthree/assets/models", path.as_posix())

    def test_packaged_model_matches_source_artifact(self):
        repo = Path(__file__).resolve().parents[4]
        source = repo / "packages" / "models" / "atlases" / "brain.glb"
        if not source.is_file():
            self.skipTest("monorepo source artifact is unavailable")
        self.assertEqual(default_brain_path().read_bytes(), source.read_bytes())

    def test_data_license_is_packaged_with_model(self):
        package = default_brain_path().parents[2]
        license_doc = package / "DATA_LICENSES.md"
        self.assertTrue(license_doc.is_file())
        self.assertIn("CC BY 4.0", license_doc.read_text())
        self.assertIn("Kristen Browne", license_doc.read_text())
        repo = Path(__file__).resolve().parents[4]
        core_doc = repo / "packages" / "libs" / "typescript" / "core" / "DATA_LICENSES.md"
        if core_doc.is_file():
            normalize = lambda text: " ".join(text.split())
            self.assertEqual(
                normalize(license_doc.read_text()),
                normalize(core_doc.read_text()),
            )

    def test_loads_multimodal_metadata(self):
        atlas = self.atlas
        self.assertEqual(atlas.id, "brain")
        self.assertEqual(atlas.version, "0.0.1")
        self.assertEqual(atlas.metadata["schema"], "brain.three.js/glb-multimodal-atlas")
        self.assertEqual(len(atlas.regions), 283)
        self.assertEqual(len(set(atlas.region_names)), 283)
        self.assertEqual(sum(r.hemisphere == "L" for r in atlas.regions), 141)
        self.assertEqual(sum(r.hemisphere == "R" for r in atlas.regions), 141)
        self.assertEqual(sum(r.hemisphere == "M" for r in atlas.regions), 1)
        coordinate_system = atlas.metadata["anatomicalCoordinateSystem"]
        self.assertEqual(coordinate_system["name"], "atlas-centered RAS millimetres")
        self.assertEqual(coordinate_system["origin"]["coordinatesMillimetres"], [0.0, 0.0, 0.0])
        self.assertIn("not an MNI", coordinate_system["origin"]["caveat"])
        multimodal = atlas.metadata["multimodal"]
        self.assertEqual(multimodal["coordinateFrame"], "anatomical-mm")
        for modality in ("eeg", "meg", "fmri", "connectome", "fnirs"):
            self.assertTrue(multimodal[modality]["supported"])

    def test_loads_detailed_anatomical_structures(self):
        atlas = self.atlas
        self.assertEqual(len(atlas.structures), 283)
        self.assertEqual(len(atlas.scaffolds), 1)
        self.assertGreater(sum(mesh.vertex_count for mesh in atlas.structures), 300_000)
        self.assertGreater(sum(mesh.face_count for mesh in atlas.structures), 600_000)
        systems = {mesh.system for mesh in atlas.structures}
        self.assertIn("cortical", systems)
        self.assertIn("subcortical", systems)
        self.assertIn("cerebellar", systems)
        self.assertIn("ventricular", systems)
        precentral = atlas.structures_by_name["L_precentral_gyrus"]
        self.assertEqual(precentral.role, "anatomical_structure")
        self.assertEqual(len(precentral.positions), precentral.vertex_count * 3)
        self.assertEqual(len(precentral.faces), precentral.face_count * 3)
        self.assertEqual(len(precentral.labels), precentral.vertex_count)
        self.assertEqual(len(precentral.colors), precentral.vertex_count * 4)
        self.assertTrue(set(precentral.labels) == {precentral.region_id})
        self.assertLess(max(precentral.faces), precentral.vertex_count)

    def test_anatomical_coordinates_are_ras_millimetres(self):
        precentral = self.atlas.structures_by_name["L_precentral_gyrus"]
        xs = precentral.positions[0::3]
        ys = precentral.positions[1::3]
        zs = precentral.positions[2::3]
        self.assertLess(sum(xs) / len(xs), 0.0)  # left hemisphere is x-negative
        self.assertGreater(sum(zs) / len(zs), 30.0)  # motor strip is superior
        occipital = self.atlas.structures_by_name["L_occipital_pole"]
        temporal = self.atlas.structures_by_name["L_temporal_pole"]
        self.assertLess(
            sum(occipital.positions[1::3]) / occipital.vertex_count,
            sum(temporal.positions[1::3]) / temporal.vertex_count,
        )

    def test_scalp_scaffold_is_closed_and_head_sized(self):
        scaffold = self.atlas.scaffolds[0]
        self.assertEqual(scaffold.name, "M_scalp_surface")
        self.assertEqual(scaffold.role, "scalp_scaffold")
        self.assertTrue(set(scaffold.labels) == {0})
        xs = scaffold.positions[0::3]
        ys = scaffold.positions[1::3]
        zs = scaffold.positions[2::3]
        self.assertGreater(max(xs) - min(xs), 170.0)
        self.assertGreater(max(ys) - min(ys), 200.0)
        self.assertGreater(max(zs) - min(zs), 190.0)

    def test_raw_gltf_coordinates_are_metre_scale(self):
        atlas = load_brain(coordinate_system="gltf")
        precentral = atlas.structures_by_name["L_precentral_gyrus"]
        self.assertLess(abs(max(precentral.positions)), 0.2)
        self.assertLess(abs(min(precentral.positions)), 0.2)


if __name__ == "__main__":
    unittest.main()
