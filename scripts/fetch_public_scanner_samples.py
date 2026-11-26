#!/usr/bin/env python3
"""
Fetch openly-licensed real clinical images from Wikimedia Commons for DermaScan & WoundScan,
and generate realistic multi-format LabScan PNG/PDF sheets for OCR benchmarking.
"""
import json
import os
from io import BytesIO
from pathlib import Path
import httpx
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
DERMA_DIR = ROOT / "data" / "sample_dermascan"
WOUND_DIR = ROOT / "data" / "sample_woundscan"
LAB_DIR = ROOT / "data" / "sample_scans"

USER_AGENT = "HEALTY-Medical-Benchmark/1.0 (https://github.com/healty-app)"

DERMA_QUERIES = [
    ("ext_melanoma.jpg", "mel", "Melanoma Maligna (Internet Clinical Sample)", "high", "Melanoma"),
    ("ext_bcc.jpg", "bcc", "Karsinoma Sel Basal (Internet Clinical Sample)", "high", "Basal cell carcinoma"),
    ("ext_akiec.jpg", "akiec", "Keratosis Aktinik (Internet Clinical Sample)", "moderate", "Actinic keratosis"),
    ("ext_bkl.jpg", "bkl", "Keratosis Seboroik (Internet Clinical Sample)", "low", "Seborrheic keratosis"),
    ("ext_nevi.jpg", "nv", "Nevus Melanositik (Internet Clinical Sample)", "low", "Melanocytic nevus"),
    ("ext_vasc.jpg", "vasc", "Lesi Vaskular / Cherry Angioma (Internet Clinical Sample)", "low", "Cherry angioma"),
]

WOUND_QUERIES = [
    ("ext_burn_degree1.jpg", "burn_degree_1", "Luka Bakar Derajat 1 (Internet Sample)", "green", False, "Sunburn erythema skin"),
    ("ext_burn_degree2.jpg", "burn_degree_2", "Luka Bakar Derajat 2 Lepuh (Internet Sample)", "yellow", False, "Second degree burn blister"),
    ("ext_burn_degree3.jpg", "burn_degree_3", "Luka Bakar Derajat 3 (Internet Sample)", "red", False, "Third degree burn"),
    ("ext_cut_superficial.jpg", "cut_superficial", "Luka Sayat / Laserasi (Internet Sample)", "green", False, "Skin laceration"),
    ("ext_infected_wound.jpg", "infected_wound", "Luka Terinfeksi Purulen (Internet Sample)", "yellow", True, "Wound infection pus"),
]


def search_wikimedia_image(client: httpx.Client, query: str) -> bytes | None:
    try:
        resp = client.get(
            "https://commons.wikimedia.org/w/api.php",
            params={
                "action": "query",
                "generator": "search",
                "gsrsearch": f"{query} filetype:bitmap",
                "gsrnamespace": "6",
                "gsrlimit": "6",
                "prop": "imageinfo",
                "iiprop": "url|mime|size",
                "iiurlwidth": "800",
                "format": "json",
            },
            timeout=25.0,
        )
        resp.raise_for_status()
        pages = (resp.json().get("query") or {}).get("pages") or {}
    except Exception:
        return None
    candidates = sorted(pages.values(), key=lambda p: p.get("index", 999))
    for page in candidates:
        infos = page.get("imageinfo") or []
        if not infos:
            continue
        info = infos[0]
        mime = (info.get("mime") or "").lower()
        if mime not in {"image/jpeg", "image/png"}:
            continue
        img_url = info.get("thumburl") or info.get("url")
        if not img_url:
            continue
        try:
            img_resp = client.get(img_url, timeout=25.0, follow_redirects=True)
            img_resp.raise_for_status()
            with Image.open(BytesIO(img_resp.content)) as im:
                rgb = im.convert("RGB")
                if rgb.width < 120 or rgb.height < 120:
                    continue
                buf = BytesIO()
                rgb.save(buf, format="JPEG", quality=90)
                return buf.getvalue()
        except Exception:
            continue
    return None


def update_manifest_samples(manifest_path: Path, new_entries: list[dict], key_field: str = "filename") -> None:
    data = json.loads(manifest_path.read_text(encoding="utf-8"))
    existing = [s for s in data.get("samples", []) if not s.get(key_field, "").startswith("ext_")]
    combined = existing + new_entries
    data["samples"] = combined
    data["total_samples"] = len(combined)
    manifest_path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def generate_lab_image_and_pdf() -> None:
    """Generate realistic multi-format lab report PNG & PDF files from existing sample_lab_*.txt."""
    manifest_path = LAB_DIR / "manifest.json"
    entries = json.loads(manifest_path.read_text(encoding="utf-8"))
    base_entries = [e for e in entries if not e["id"].startswith("sample_lab_img_") and not e["id"].startswith("sample_lab_pdf_")]

    font = ImageFont.truetype("/usr/share/fonts/TTF/DejaVuSansMono.ttf", 24)
    new_entries = []
    for entry in base_entries:
        txt_path = ROOT / entry["file_path"]
        lines = [line.rstrip() for line in txt_path.read_text(encoding="utf-8").splitlines() if line.strip()]
        img_h = max(720, 120 + len(lines) * 40)
        img = Image.new("RGB", (1400, img_h), color=(252, 252, 250))
        draw = ImageDraw.Draw(img)
        y = 48
        for line in lines:
            draw.text((48, y), line, fill=(20, 24, 32), font=font)
            y += 40

        stem = txt_path.stem
        png_rel = f"data/sample_scans/{stem}.png"
        pdf_rel = f"data/sample_scans/{stem}.pdf"
        img.save(ROOT / png_rel, format="PNG")
        img.save(ROOT / pdf_rel, format="PDF", resolution=150.0)

        img_entry = dict(entry)
        img_entry["id"] = f"sample_lab_img_{stem.replace('sample_lab_', '')}"
        img_entry["title"] = f"{entry['title']} (Foto/PNG)"
        img_entry["file_path"] = png_rel
        new_entries.append(img_entry)

        pdf_entry = dict(entry)
        pdf_entry["id"] = f"sample_lab_pdf_{stem.replace('sample_lab_', '')}"
        pdf_entry["title"] = f"{entry['title']} (PDF Scan)"
        pdf_entry["file_path"] = pdf_rel
        new_entries.append(pdf_entry)

    manifest_path.write_text(json.dumps(base_entries + new_entries, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def main() -> None:
    headers = {"User-Agent": USER_AGENT}
    with httpx.Client(headers=headers) as client:
        derma_added = []
        for filename, code, expected_class, expected_risk, query in DERMA_QUERIES:
            raw = search_wikimedia_image(client, query)
            if raw:
                (DERMA_DIR / filename).write_bytes(raw)
                derma_added.append({
                    "filename": filename,
                    "code": code,
                    "expected_class": expected_class,
                    "expected_risk": expected_risk,
                    "source": "Wikimedia Commons",
                })
                print(f"[DermaScan] Downloaded {filename} ({len(raw)} bytes)")
            else:
                print(f"[DermaScan] WARN: failed to fetch {filename}")
        update_manifest_samples(DERMA_DIR / "manifest.json", derma_added)

        wound_added = []
        for filename, key, expected_type, expected_emergency, infection_signs, query in WOUND_QUERIES:
            raw = search_wikimedia_image(client, query)
            if raw:
                (WOUND_DIR / filename).write_bytes(raw)
                wound_added.append({
                    "filename": filename,
                    "key": key,
                    "expected_type": expected_type,
                    "expected_emergency": expected_emergency,
                    "infection_signs": infection_signs,
                    "source": "Wikimedia Commons",
                })
                print(f"[WoundScan] Downloaded {filename} ({len(raw)} bytes)")
            else:
                print(f"[WoundScan] WARN: failed to fetch {filename}")
        update_manifest_samples(WOUND_DIR / "manifest.json", wound_added)

    generate_lab_image_and_pdf()
    print("[LabScan] Generated PNG & PDF sample reports.")


if __name__ == "__main__":
    main()
