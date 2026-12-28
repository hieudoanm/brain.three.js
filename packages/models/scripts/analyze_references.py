#!/usr/bin/env python3
"""Summarize the anatomical reference GLBs used to tune brainthree20.

The references are not required to generate or validate the atlas. This report
keeps the provenance and quantitative lessons of that comparison explicit:
whole-cortex dimensions, the inventory of named cortical structures, and the
coarse macro-region proportions used as reference-inspired targets.
"""

from __future__ import annotations

import sys
from pathlib import Path

from validate_models import accessor_values, read_glb, vector_rows

ROOT = Path(__file__).resolve().parents[1]
REFERENCE_DIR = ROOT / "references"

MACRO_REGION_STRUCTURES = {
    "frontal_pole": [
        "frontal_pole",
        "frontomarginal_gyrus",
        "rostral_gyrus",
    ],
    "dorsolateral_frontal": [
        "superior_frontal_gyrus",
        "middle_frontal_gyrus",
        "inferior_frontal_gyrus_triangular_part",
        "inferior_frontal_gyrus_opercular_part",
        "frontal_operculum",
    ],
    "orbitofrontal": [
        "gyrus_rectus_straight_gyrus",
        "medial_orbital_gyrus",
        "anterior_intermediate_orbital_gyrus",
        "posterior_intermediate_orbital_gyrus",
        "lateral_orbital_gyrus",
        "lateral_olfactory_gyrus",
    ],
    "sensorimotor": [
        "precentral_gyrus",
        "postcentral_gyrus",
        "paracentral_lobule_rostral_part",
        "paracentral_lobule_caudal_part",
    ],
    "superior_parietal": [
        "supraparietal_lobule",
        "precuneus",
    ],
    "inferior_parietal": [
        "supramarginal_gyrus",
        "angular_gyrus",
        "parietal_operculum",
    ],
    "occipital": [
        "occipital_pole",
        "cuneus",
        "lingual_gyrus_medial_occipitotemporal_gyrus",
        "lateral_occipitotemporal_fusiform_gyrus_occipital_part",
        "inferior_occipital_gyrus",
        "superior_occipital_gyrus",
    ],
    "superior_temporal": [
        "superior_temporal_gyrus",
        "transverse_temporal_gyrus_Heschls_gyrus",
        "planum_temporale",
        "temporal_pole",
    ],
    "inferior_temporal": [
        "middle_temporal_gyrus",
        "inferior_temporal_gyrus",
        "occipitotemporal_fusiform_gyrus_temporal_part",
        "perirhinal_gyrus_rostral_part_of_FuGt",
    ],
    "medial_cortical": [
        "frontal_agranular_insular_cortex_area_Fl",
        "temporal_agranular_insular_cortex_area_Tl",
        "cingulate_gyrus_rostral_anterior_part",
        "cingulate_gyrus_caudal_posterior_part",
        "subcallosal_gyrus_parolfactory_gyrus",
        "anterior_parahippocampal_gyrus",
        "posterior_parahippocampal_gyrus",
        "gyrus_ambiens",
        "long_insular_gyri",
        "short_insular_gyri",
        "limen_insula",
        "paracingulate_gyrus",
    ],
}


def reference_structures(path: Path, hemisphere: str = "L") -> dict[str, dict]:
    document, binary = read_glb(path)
    rows = {}
    for node in document.get("nodes", []):
        mesh_index = node.get("mesh")
        name = node.get("name", "")
        if mesh_index is None or not name.endswith(f"_{hemisphere}"):
            continue
        vertex_count = 0
        positions = []
        for primitive in document["meshes"][mesh_index].get("primitives", []):
            position_data = accessor_values(
                document, binary, primitive["attributes"]["POSITION"]
            )
            vertex_count += position_data["count"]
            positions.extend(vector_rows(position_data["values"], 3))
        rows[name] = {
            "vertexCount": vertex_count,
            "positions": positions,
            "label": node.get("extras", {}).get("label", "-"),
            "ontologyId": node.get("extras", {}).get("ontologyid", "-"),
        }
    return rows


def structure_key(name: str) -> str:
    return name.removeprefix("Allen_").removesuffix("_L").removesuffix("_R")


def matching_count(structures: dict[str, dict], needles: list[str]) -> int:
    wanted = set(needles)
    return sum(
        row["vertexCount"]
        for name, row in structures.items()
        if structure_key(name) in wanted
    )


def summarize(path: Path) -> None:
    document, _binary = read_glb(path)
    structures = reference_structures(path)
    cortical_names = {
        name
        for name in structures
        if structure_key(name)
        in {needle for needles in MACRO_REGION_STRUCTURES.values() for needle in needles}
    }
    cortical_positions = [
        position
        for name in cortical_names
        for position in structures[name]["positions"]
    ]
    spans = []
    for axis in range(3):
        values = [position[axis] * 1000.0 for position in cortical_positions]
        spans.append(max(values) - min(values))

    ontology = sum(row["ontologyId"].startswith("UBERON:") for row in structures.values())
    totals = {
        region: matching_count(structures, needles)
        for region, needles in MACRO_REGION_STRUCTURES.items()
    }
    total_count = sum(totals.values())

    print(f"{path.name}")
    print(
        "  container: "
        f"{len(document.get('nodes', []))} nodes, "
        f"{len(document.get('meshes', []))} meshes, "
        f"{len(structures)} left-hemisphere structures, "
        f"{ontology} left structures with UBERON identifiers"
    )
    print(
        "  cortical structure spans (mm, source axes): "
        f"x {spans[0]:.1f}, y {spans[1]:.1f}, z {spans[2]:.1f}"
    )
    print("  reference-inspired macro-region vertex shares:")
    for region, count in totals.items():
        print(f"    {region:22s} {count:6d} vertices  {count / total_count * 100.0:4.1f}%")


def main() -> int:
    paths = sorted(REFERENCE_DIR.glob("*.glb"))
    if not paths:
        print(f"no reference GLBs found in {REFERENCE_DIR}", file=sys.stderr)
        return 1
    for path in paths:
        summarize(path)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
