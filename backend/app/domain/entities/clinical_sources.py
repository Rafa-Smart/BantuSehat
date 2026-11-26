from dataclasses import dataclass
from urllib.parse import urlparse


@dataclass(frozen=True)
class OfficialClinicalSource:
    """Metadata for an accredited Indonesian or global clinical reference source."""

    title: str
    description: str
    authority: str
    url: str


OFFICIAL_CLINICAL_SOURCES: tuple[OfficialClinicalSource, ...] = (
    OfficialClinicalSource(
        title="KMK No. HK.01.07/MENKES/1186/2022",
        description="Panduan Praktik Klinis Bagi Dokter di Fasilitas Pelayanan Kesehatan Tingkat Pertama (FKTP)",
        authority="Kementerian Kesehatan Republik Indonesia",
        url="https://jdih.kemkes.go.id/peraturan/detail/kmk-1186-2022-panduan-praktik-klinis-dokter-fktp",
    ),
    OfficialClinicalSource(
        title="PNPK Kemenkes RI (Pedoman Nasional Pelayanan Kedokteran)",
        description="Standar tata laksana penyakit rujukan spesialistik: Stroke Akut, Tuberkulosis, Gagal Jantung, PGK",
        authority="Direktorat Jenderal Pelayanan Kesehatan Kemenkes RI",
        url="https://yankes.kemkes.go.id",
    ),
    OfficialClinicalSource(
        title="PIONAS BPOM RI (Pusat Informasi Obat Nasional)",
        description="Monografi resmi obat terdaftar BPOM: Dosis, Kontraindikasi, Peringatan Kehamilan, Interaksi Obat",
        authority="Badan Pengawas Obat dan Makanan Republik Indonesia",
        url="https://pionas.pom.go.id",
    ),
    OfficialClinicalSource(
        title="SATUSEHAT Kamus Farmasi & Alkes (KFA)",
        description="Master data obat, alkes, dan terminologi medis terstandarisasi Kemenkes RI",
        authority="Kementerian Kesehatan Republik Indonesia",
        url="https://satusehat.kemkes.go.id/kfa",
    ),
    OfficialClinicalSource(
        title="Formularium Nasional (Fornas) Kemenkes",
        description="Daftar obat terpilih yang wajib tersedia di faskes primer dan rujukan",
        authority="Kementerian Kesehatan Republik Indonesia",
        url="https://e-fornas.kemkes.go.id/",
    ),
    OfficialClinicalSource(
        title="WHO Guidelines (World Health Organization)",
        description="Panduan klinis eliminasi malaria ACT, MTBS pneumonia balita, dan pencegahan infeksi global",
        authority="World Health Organization (WHO)",
        url="https://www.who.int/publications",
    ),
    OfficialClinicalSource(
        title="NIH MedlinePlus Medical Encyclopedia",
        description="Ensiklopedia klinis publik komprehensif: Tiroid, Autoimun, Kesehatan Mental, Fatty Liver",
        authority="U.S. National Library of Medicine (NIH)",
        url="https://medlineplus.gov",
    ),
    OfficialClinicalSource(
        title="Sistem Penanggulangan Gawat Darurat Terpadu (SPGDT) 119",
        description="Layanan panggilan darurat medis ambulans dan pra-faskes nasional",
        authority="Kementerian Kesehatan Republik Indonesia",
        url="https://kemkes.go.id",
    ),
)

ALLOWED_CITATION_DOMAINS: tuple[str, ...] = (
    "kemkes.go.id",
    "pionas.pom.go.id",
    "who.int",
    "medlineplus.gov",
)


def is_allowed_citation_url(url: str) -> bool:
    """Verify citation URL uses HTTPS on an accredited medical authority host."""
    try:
        parsed_url = urlparse(url)
    except ValueError:
        return False
    host = (parsed_url.hostname or "").lower()
    allowed_host = any(
        host == domain or host.endswith("." + domain)
        for domain in ALLOWED_CITATION_DOMAINS
    )
    return (
        parsed_url.scheme == "https"
        and allowed_host
        and not parsed_url.username
        and not parsed_url.password
    )
