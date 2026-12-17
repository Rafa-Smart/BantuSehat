"""Additional CBC measurements evaluated only against the report's own interval."""

_MEASUREMENTS = (
    ("RDW", "788-0", ("rdw",), "%", "Ukuran seberapa beragam besar sel darah merah."),
    ("MPV", "32623-1", ("mpv",), "fL", "Ukuran rata-rata trombosit atau keping darah."),
    ("Neutrofil absolut", "751-8", ("absolute neutrophils", "neutrophils (absolute)"), "/uL",
     "Jumlah neutrofil, sel darah putih yang membantu tubuh melawan infeksi."),
    ("Limfosit absolut", "731-0", ("absolute lymphocytes", "lymphocytes (absolute)", "lymphs (absolute)"), "/uL",
     "Jumlah limfosit, sel darah putih yang berperan dalam respons kekebalan."),
    ("Monosit absolut", "742-7", ("absolute monocytes", "monocytes (absolute)", "monocytes(absolute)"), "/uL",
     "Jumlah monosit, sel darah putih yang membantu membersihkan sisa sel dan melawan infeksi."),
    ("Eosinofil absolut", "711-2", ("absolute eosinophils", "eos (absolute)"), "/uL",
     "Jumlah eosinofil, sel darah putih yang berperan pada respons alergi dan terhadap parasit."),
    ("Basofil absolut", "704-7", ("absolute basophils", "baso (absolute)"), "/uL",
     "Jumlah basofil, sel darah putih yang ikut berperan dalam reaksi alergi."),
)

CBC_PRINTED_INTERVAL_TESTS = tuple(
    dict(canonical_name=name, loinc_code=code, aliases=(name, *aliases), unit=unit,
         description=description, requires_printed_interval=True)
    for name, code, aliases, unit, description in _MEASUREMENTS
)
