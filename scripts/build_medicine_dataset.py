"""
Bangun data/seed_medicines.json dari sumber resmi, tanpa mengetik data manual.

Input  : data/medicine_targets.json (daftar obat yang dipilih tim).
Sumber : - Cek BPOM (https://cekbpom.pom.go.id): satu produk terdaftar per target, termasuk NIE,
           nama produk, pendaftar, bentuk sediaan, dan masa berlaku izin edar.
         - PIONAS/IONI BPOM (https://pionas.pom.go.id/monografi/<slug>): indikasi, peringatan,
           kontraindikasi, dan dosis. Situs PIONAS sering tidak tersedia, jadi teks diambil dari
           arsip web.archive.org; URL arsip dicatat di clinical_source_archive.
Golongan obat diturunkan dari huruf kedua NIE (B = Bebas, T = Bebas Terbatas, K = Keras).
Jalankan ulang sebelum 90 hari agar verified_at tidak kedaluwarsa.
"""

import html
import http.cookiejar
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from datetime import date, datetime, timedelta, timezone
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TARGETS = ROOT / "data" / "medicine_targets.json"
OUT = ROOT / "data" / "seed_medicines.json"
BPOM = "https://cekbpom.pom.go.id"
UA = "Mozilla/5.0 (bantusehat-seed)"
MIN_VALIDITY = timedelta(days=180)
MAX_DETAILS_PER_TARGET = 25
DRUG_CLASS = {"B": "Bebas", "T": "Bebas Terbatas", "K": "Keras"}
FORM_SYNONYMS = {
    "TABLET": ("TABLET", "KAPLET"),
    "KAPSUL": ("KAPSUL", "CAPSULE"),
    "SUSPENSI": ("SUSPENSI", "SUSPENSION"),
    "SERBUK": ("SERBUK", "POWDER", "GRANUL"),
    "LARUTAN": ("LARUTAN", "SOLUTION", "LIQUID", "CAIRAN"),
    "KRIM": ("KRIM", "CREAM"),
    "SALEP MATA": ("SALEP MATA", "EYE OINTMENT", "OPHTHALMIC OINTMENT"),
    "TETES MATA": ("TETES MATA", "EYE DROP", "OPHTHALMIC SOLUTION"),
}
# Kata pada kolom Kemasan di daftar Cek BPOM; hanya untuk mendahulukan kandidat, bukan bukti bentuk.
PACKAGE_HINTS = {
    "TABLET": ("TABLET", "KAPLET"), "KAPSUL": ("KAPSUL",), "SUSPENSI": ("BOTOL",), "SERBUK": ("SACHET", "SASET", "KANTONG"),
    "LARUTAN": ("BOTOL",), "KRIM": ("TUBE",), "SALEP MATA": ("TUBE",), "TETES MATA": ("BOTOL", "FLAKON"),
}
SEARCH_PAGES = 5
SECTIONS = ("Indikasi", "Peringatan", "Interaksi", "Kontraindikasi", "Efek Samping", "Dosis", "Penggunaan")
# Kata garam/hidrat/bentuk yang boleh menyertai zat aktif tanpa berarti kombinasi zat aktif lain.
SALT_WORDS = frozenset("""ACID HYDROCHLORIDE HCL SODIUM POTASSIUM CALCIUM MAGNESIUM SULFATE SULPHATE MALEATE
    BESILATE BESYLATE CILEXETIL TRIHYDRATE DIHYDRATE MONOHYDRATE HYDRATE ANHYDROUS NITRATE SILVER ACETATE
    HYDROBROMIDE MESYLATE FUMARATE SUCCINATE TARTRATE CITRATE PHOSPHATE MICRONIZED MICRONISED
    DRIED GEL PELLET PELLETS ENTERIC COATED KOMBINASI""".split())


class _Text(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts, self.skip = [], 0

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self.skip += 1
        if tag in ("p", "br", "div", "li", "h1", "h2", "h3", "tr"):
            self.parts.append("\n")

    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self.skip = max(0, self.skip - 1)
        if tag in ("p", "div", "li", "h1", "h2", "h3", "tr"):
            self.parts.append("\n")

    def handle_data(self, data):
        if not self.skip:
            self.parts.append(data)


def html_text(raw: str) -> str:
    parser = _Text()
    parser.feed(raw)
    return re.sub(r"[ \t\xa0]+", " ", "".join(parser.parts))


def fetch(opener, url, data=None, headers=None, tries=5):
    for attempt in range(tries):
        try:
            req = urllib.request.Request(url, data=data, headers={"User-Agent": UA, **(headers or {})})
            with opener.open(req, timeout=120) as resp:
                return resp.read().decode("utf-8", "ignore")
        except Exception:
            if attempt == tries - 1:
                raise
            time.sleep(6 * (attempt + 1))


# ---------- PIONAS ----------
def pionas_sections(opener, slug):
    api = f"https://archive.org/wayback/available?url=pionas.pom.go.id/monografi/{slug}"
    closest = json.loads(fetch(opener, api)).get("archived_snapshots", {}).get("closest")
    if not closest:
        raise LookupError(f"Tidak ada arsip PIONAS untuk {slug}")
    archive = closest["url"].replace("http://web.archive.org", "https://web.archive.org")
    for _ in range(4):
        raw = fetch(opener, archive.replace("/http", "id_/http", 1))
        if "Temporarily Offline" not in raw:
            break
        time.sleep(10)
    text = html_text(raw)
    ends = [i for i in (text.find("List Nama Dagang"), text.find("Kontak PIO Nas")) if i > 0]
    text = text[: min(ends) if ends else None]
    pattern = r"\n\s*(%s)\s*:\s*" % "|".join(SECTIONS)
    pieces = re.split(pattern, text)
    found = {}
    for name, body in zip(pieces[1::2], pieces[2::2]):
        body = re.sub(r"\s*\n\s*", " ", body).strip()
        # Rujukan silang ("lihat pada sefaklor") bukan isi klinis halaman ini.
        if name not in found and body and not re.fullmatch(r"(?i)lihat\b[^.;]*[.;]?", body):
            found[name] = body
    # Monografi sediaan topikal/mata memakai "Penggunaan" sebagai pengganti "Dosis".
    if "Dosis" not in found and "Penggunaan" in found:
        found["Dosis"] = found["Penggunaan"]
    if "Indikasi" not in found or "Dosis" not in found:
        raise LookupError(f"Bagian Indikasi/Dosis tidak ditemukan di monografi {slug}")
    return found, archive


# ---------- Cek BPOM ----------
class Bpom:
    def __init__(self):
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
        page = fetch(self.opener, f"{BPOM}/all-produk")
        self.token = re.search(r'name="csrf-token" content="([^"]+)"', page).group(1)

    def search(self, product_name="", ingredients=""):
        rows = []
        for page in range(SEARCH_PAGES):
            body = {"draw": str(page + 1), "start": str(page * 100), "length": "100",
                    "product_name": product_name, "ingredients": ingredients}
            for i, col in enumerate(("PRODUCT_ID", "PRODUCT_REGISTER", "PRODUCT_NAME", "MANUFACTURER_NAME")):
                body[f"columns[{i}][data]"] = col
            raw = fetch(self.opener, f"{BPOM}/produk-dt/all", data=urllib.parse.urlencode(body).encode(), headers={
                "X-CSRF-TOKEN": self.token, "X-Requested-With": "XMLHttpRequest",
                "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
            })
            chunk = json.loads(raw).get("data", [])
            rows.extend(chunk)
            if len(chunk) < 100:
                break
        return rows

    def detail(self, row):
        url = f"{BPOM}/produk/{row['PRODUCT_ID']}/{row['APPLICATION_ID']}/detail"
        raw = fetch(self.opener, url)
        text = re.sub(r"\s+", " ", html_text(raw))

        def field(label, nxt):
            m = re.search(rf"{label}\s+(.*?)\s+{nxt}", text)
            return m.group(1).strip() if m else ""

        return url, {
            "expires": field(r"Masa Berlaku s/d", "Komposisi"),
            "composition": field("Komposisi", "Pendaftar"),
            "registrant": field("Pendaftar", r"(?:Diproduksi Oleh|Bentuk Sediaan)"),
            "form": field("Bentuk Sediaan", "Kemasan"),
        }


def norm(value: str) -> str:
    return re.sub(r"\s+", " ", value.upper().replace(",", ".")).strip()


def pick_product(bpom, target, today):
    rows = bpom.search(product_name=target["bpom_name"]) if target.get("bpom_name") else []
    if target.get("bpom_ingredient"):
        rows += bpom.search(ingredients=target["bpom_ingredient"])
    latest = {}
    for row in rows:
        nie = (row.get("PRODUCT_REGISTER") or "").strip()
        if len(nie) > 2 and nie[1] in DRUG_CLASS and nie[0] in "DG":
            if nie not in latest or row["PRODUCT_DATE"] > latest[nie]["PRODUCT_DATE"]:
                latest[nie] = row
    forms = FORM_SYNONYMS[target["form"]]
    hints = PACKAGE_HINTS[target["form"]]
    ingredient = target["ingredient"].upper()
    ranked = sorted(latest.values(), key=lambda r: r["PRODUCT_DATE"], reverse=True)
    ranked.sort(key=lambda r: not any(h in (r.get("PRODUCT_PACKAGE") or "").upper() for h in hints))
    for row in ranked[:MAX_DETAILS_PER_TARGET]:
        url, info = bpom.detail(row)
        form, composition = norm(info["form"]), norm(info["composition"])
        try:
            expires = date.fromisoformat(info["expires"][:10])
        except ValueError:
            continue
        words, wanted = set(re.findall(r"[A-Z]+", composition)), set(ingredient.split())
        single = target.get("allow_combination") or not (words - wanted - SALT_WORDS)
        if (expires - today >= MIN_VALIDITY and any(f in form for f in forms)
                and wanted <= words and single):
            return row, url, info, expires
    return None


def build():
    targets = json.loads(TARGETS.read_text(encoding="utf-8"))
    now = datetime.now(timezone.utc).replace(microsecond=0)
    bpom, web = Bpom(), urllib.request.build_opener()
    records, failures = [], []
    for target in targets:
        label = target["label"]
        try:
            picked = pick_product(bpom, target, now.date())
            if not picked:
                raise LookupError("produk BPOM yang cocok & masih berlaku tidak ditemukan")
            row, detail_url, info, expires = picked
            sections, archive = pionas_sections(web, target["pionas"])
        except Exception as exc:
            failures.append(f"{label}: {exc}")
            print(f"❌ {label}: {exc}")
            continue
        nie = row["PRODUCT_REGISTER"].strip()
        if target["form"] == "TABLET" and "TABLET" not in info["form"].upper():
            label = re.sub(r"\bTablet\b", "Kaplet", label)
        drug_class = DRUG_CLASS[nie[1]]
        records.append({
            "generic_name": label,
            "brand_names": [html.unescape(row["PRODUCT_NAME"]).strip()],
            "drug_class": drug_class,
            "indication": sections["Indikasi"],
            "standard_dosage": sections["Dosis"],
            "contraindications": sections.get("Kontraindikasi"),
            "warnings": sections.get("Peringatan", ""),
            "online_search_query": label,
            "is_prescription_required": drug_class == "Keras",
            "is_verified": True,
            "bpom_registration_number": nie,
            "bpom_registrant": info["registrant"],
            "bpom_dosage_form": info["form"],
            "source_url": detail_url,
            "clinical_source_url": f"https://pionas.pom.go.id/monografi/{target['pionas']}",
            "clinical_source_archive": archive,
            "verified_at": now.isoformat(),
            "registration_expires_at": expires.isoformat(),
        })
        print(f"✅ {label}: {nie} {html.unescape(row['PRODUCT_NAME']).strip()} ({info['form']}), berlaku s/d {expires}")
    return records, failures


def main() -> int:
    records, failures = build()
    if failures:
        print(f"\n❌ {len(failures)} target gagal; {OUT.name} tidak diubah. Perbaiki data/medicine_targets.json.")
        return 1
    OUT.write_text(json.dumps(records, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"\n✅ {len(records)} obat ditulis ke {OUT.name}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
