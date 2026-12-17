import asyncio
from io import BytesIO
from typing import Any, Dict, Tuple
import httpx
from PIL import Image, ImageOps, UnidentifiedImageError


async def post_json_with_retry(
    endpoint: str,
    headers: Dict[str, str],
    payload: Dict[str, Any],
    timeout: float = 35.0,
    max_attempts: int = 4,
) -> Dict[str, Any]:
    """Send async POST JSON request with backoff retry on transient 429/503 rate limits."""
    async with httpx.AsyncClient(timeout=timeout) as client:
        for attempt in range(max_attempts):
            res = await client.post(endpoint, headers=headers, json=payload)
            if res.status_code in {429, 503} and attempt < max_attempts - 1:
                retry_after = res.headers.get("Retry-After")
                try:
                    parsed_ra = float(retry_after) if retry_after else None
                except ValueError:
                    parsed_ra = None
                if parsed_ra is not None and parsed_ra > 30.0:
                    res.raise_for_status()
                delay = max(3.0, parsed_ra) if parsed_ra is not None else 5.0 * (attempt + 1)
                await asyncio.sleep(delay)
                continue
            res.raise_for_status()
            return res.json()
    raise RuntimeError("Exceeded max retry attempts")


def normalize_image_for_vision(image_bytes: bytes, max_dim: int = 1024) -> bytes:
    """Normalize EXIF orientation and bound max image dimension to keep Vision features sharp."""
    try:
        with Image.open(BytesIO(image_bytes)) as img:
            rgb = ImageOps.exif_transpose(img).convert("RGB")
            if max(rgb.width, rgb.height) > max_dim:
                rgb.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
            buf = BytesIO()
            rgb.save(buf, format="JPEG", quality=92)
            return buf.getvalue()
    except (UnidentifiedImageError, OSError, ValueError):
        return image_bytes


def crop_focal_box(
    image_bytes: bytes,
    focal_box: Tuple[int, int, int, int],
    padding_ratio: float = 0.15,
) -> bytes:
    """Crop the [ymin, xmin, ymax, xmax] (0-1000 normalized) region with padding for second-pass review."""
    ymin, xmin, ymax, xmax = focal_box
    with Image.open(BytesIO(image_bytes)) as img:
        rgb = ImageOps.exif_transpose(img).convert("RGB")
        w, h = rgb.size
        box_h = max(1, ymax - ymin)
        box_w = max(1, xmax - xmin)
        pad_y = int(box_h * padding_ratio)
        pad_x = int(box_w * padding_ratio)
        top = max(0, int((ymin - pad_y) / 1000.0 * h))
        left = max(0, int((xmin - pad_x) / 1000.0 * w))
        bottom = min(h, int((ymax + pad_y) / 1000.0 * h))
        right = min(w, int((xmax + pad_x) / 1000.0 * w))
        if right <= left + 16 or bottom <= top + 16:
            return image_bytes
        cropped = rgb.crop((left, top, right, bottom))
        buf = BytesIO()
        cropped.save(buf, format="JPEG", quality=92)
        return buf.getvalue()


SKIN_DIFFERENTIAL_RUBRIC = (
    "LANGKAH 1 — TENTUKAN CAKUPAN SEBELUM MENILAI HAM10000:\n"
    "- 'wound': luka terbuka, lecet/abrasi, sayatan, keropeng akibat trauma, perdarahan, atau dasar luka. Ini BUKAN kelas kanker; jangan paksa menjadi mel/bcc/akiec.\n"
    "- 'inflammatory': ruam menyebar, iritasi, jerawat, gigitan serangga, dermatitis, atau peradangan non-spesifik tanpa satu lesi berpigmen dominan. Jangan paksa menjadi kelas tumor.\n"
    "- 'not_assessable': tidak ada satu lesi target yang jelas, area tertutup rambut/balutan, terlalu jauh, atau pola tidak cocok dengan kelas di bawah.\n"
    "Pilih salah satu kode di atas bila sesuai. Hanya lanjut ke tujuh kelas HAM10000 bila tampak satu lesi kulit berpigmen/bertumor yang jelas.\n"
    "LANGKAH 2 — RUBRIK PEMBEDA VISUAL HAM10000/ISIC:\n"
    "- 'mel' (Melanoma): pigmentasi sangat heterogen (hitam, cokelat tua, biru-abu, merah/putih), "
    "asimetris jelas, tepi berlekuk/tidak tegas. Jangan salah klasifikasi sebagai 'bkl' atau 'nv' jika warna multi-rona dan asimetris.\n"
    "- 'bcc' (Basal Cell Carcinoma): nodul berkilau seperti mutiara (pearly rolled border), "
    "atau plak eritematosa soliter berbatas tegas dengan tepi meninggi/mengkilap, telangiektasia, atau erosi/krusta sentral.\n"
    "- 'akiec' (Actinic Keratosis): bercak/papul kering bersisik kasar (gritty scale) multipel pada kulit menua/terpapar matahari kronis tanpa tepi mutiara mengkilap.\n"
    "- 'bkl' (Benign Keratosis / Seborrheic Keratosis): plak/papul kecokelatan tampak seperti menempel (stuck-on), "
    "permukaan verukosa/berlilin (waxy) dengan batas cukup tegas, sering multipel pada batang tubuh/punggung; jangan pilih 'nv' jika tampak menempel/berlilin.\n"
    "- 'nv' (Melanocytic Nevi): tahi lalat soliter datar atau kubah halus simetris, warna seragam (cokelat muda-tua merata), tidak bersisik/berlilin.\n"
    "- 'df' (Dermatofibroma): nodul kecil keras berwarna cokelat-merah muda dengan tepi memudar dan dimple sign.\n"
    "- 'vasc' (Vascular Lesion): papula/lesi merah cerah hingga ungu-kebiruan (mis. cherry angioma / hemangioma) berbatas tegas.\n"
)

WOUND_DIFFERENTIAL_RUBRIC = (
    "RUBRIK PEMBEDA VISUAL LUKA (perhatikan ciri khas jaringan sebelum memilih wound_type_key):\n"
    "- 'not_wound': tidak tampak luka terbuka yang jelas, atau gambar lebih menyerupai ruam/benjolan/kulit utuh. Jangan paksa menjadi luka bakar atau luka terinfeksi.\n"
    "- 'minor_wound': tampak cedera kulit ringan tetapi cirinya tidak cukup khas untuk kategori lain dan tidak ada tanda bahaya visual.\n"
    "Kemerahan lokal ringan pada goresan baru, keropeng kering, atau bayangan saja tidak cukup untuk memilih infected_wound. "
    "Pisahkan cairan yang terlihat dari bentuk yang baru diduga dan jelaskan bila foto tidak cukup jelas.\n"
    "- 'abrasion': luka lecet mekanis superfisial dengan kulit terkelupas dangkal, permukaan merah muda/merah, dan mungkin perdarahan ringan tanpa nanah atau kemerahan meluas.\n"
    "- 'burn_degree_1': HANYA kemerahan (eritema) kulit kering utuh rata TANPA pengelupasan/denudasi epidermis, TANPA lepuh/bula, dan TANPA jaringan nekrotik.\n"
    "- 'burn_degree_2': tampak pengelupasan/denudasi epidermis akibat luka bakar termal atau lepuh/bula berisi cairan bening. JANGAN pilih 'burn_degree_2' jika tampak luka lecet mekanis dengan darah segar atau titik pus/abses dengan selulitis meluas.\n"
    "- 'burn_degree_3': kulit hangus, hitam kecokelatan kering, putih/kuning lilin, atau eschar keras seperti kulit samak berbatas tegas akibat luka bakar dalam.\n"
    "- 'cut_superficial': luka sayat linear dangkal akibat benda tajam TANPA nanah/eksudat kekuningan dan TANPA kemerahan selulitis meluas di sekitar luka.\n"
    "- 'cut_deep': luka sayat/robek dalam dan menganga tampak lapisan subkutan/lemak/otot.\n"
    "- 'puncture_wound': luka tusuk kecil berdiameter sempit namun tampak dalam.\n"
    "- 'infected_wound': tampak abses/furunkel/pus atau eksudat kekuningan/keruh di pusat luka disertai kemerahan selulitis meluas dan bengkak (wajib infection_signs: true). Meski luka sentral tampak kecil atau linear, jika ada eksudat kekuningan/pus dan kemerahan selulitis meluas di sekitarnya, WAJIB pilih 'infected_wound' (JANGAN pilih 'cut_superficial' atau 'burn_degree_2').\n"
    "- 'diabetic_ulcer': ulkus/tukak kronis berlubang dalam pada telapak kaki/jari kaki pasien diabetes dengan tepi kalus tebal hiperkeratotik (bukan eschar luka bakar).\n"
)
