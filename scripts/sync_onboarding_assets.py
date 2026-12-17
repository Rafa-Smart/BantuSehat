"""Bundle the edited introduction artwork for web and Flutter.

Some source Lottie files contain [R, G, B, A, A] color arrays. The final
alpha value is duplicated; Flutter's Lottie parser expects [R, G, B, A].
The normalization leaves the source artwork untouched.
"""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "maskot" / "introduction"
DESTINATIONS = (
    ROOT / "web" / "public" / "lottie" / "introduction",
    ROOT / "mobile" / "assets" / "lottie" / "introduction",
)
NAMES = (
    "health_welcome.json",
    "doctor_patient.json",
    "document_scan.json",
    "emergency_ambulance.json",
    "privacy_security.json",
)


def normalize_color_value(node: object) -> object:
    if isinstance(node, list):
        if (
            len(node) == 5
            and all(isinstance(value, (int, float)) for value in node)
            and node[3] == node[4]
        ):
            return node[:4]
        return [normalize_color_value(value) for value in node]
    if isinstance(node, dict):
        return {key: normalize_color_value(value) for key, value in node.items()}
    return node


def normalize_colors(node: object) -> object:
    if isinstance(node, dict):
        for key, value in node.items():
            if key == "c" and isinstance(value, dict) and "k" in value:
                value["k"] = normalize_color_value(value["k"])
            else:
                normalize_colors(value)
    elif isinstance(node, list):
        for value in node:
            normalize_colors(value)
    return node


def main() -> None:
    for name in NAMES:
        source = SOURCE / name
        data = normalize_colors(json.loads(source.read_text(encoding="utf-8")))
        encoded = json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n"
        for destination in DESTINATIONS:
            destination.mkdir(parents=True, exist_ok=True)
            (destination / name).write_text(encoded, encoding="utf-8")


if __name__ == "__main__":
    main()
