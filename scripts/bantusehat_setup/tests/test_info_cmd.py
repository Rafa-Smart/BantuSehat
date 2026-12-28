"""./bantusehat info: setiap perintah terdokumentasi lengkap dan tidak melenceng dari CLI."""
from __future__ import annotations

import runpy
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from bantusehat_setup import infocmd, wizard  # noqa: E402

REPO = Path(__file__).resolve().parents[3]
CLI = runpy.run_path(str(REPO / "bantusehat"), run_name="bantusehat_cli")


def _run(args):
    lines = []
    code = infocmd.run_info(wizard.UI(out=lines.append, color=False), args)
    return code, "\n".join(lines)


def test_every_dispatched_command_has_an_info_entry():
    heads = {e.name.split()[0] for e in infocmd.ENTRIES}
    assert set(CLI["DISPATCH"]) <= heads


def test_every_help_row_is_explained_by_info():
    for _, rows in CLI["HELP_GROUPS"]:
        for name, _ in rows:
            query = name.replace("[perintah]", "").replace("[layanan]", "").replace("[grup]", "")
            query = query.replace("[id]", "").replace("<id>", "").replace("<penyedia>", "").replace("(port bentrok)", "")
            query = query.replace("--studio", "").replace("--live", "").replace("[--cloud]", "")
            assert infocmd.find(query.strip()), name


def test_every_cli_alias_is_explained():
    assert set(CLI["ALIASES"]) == set(infocmd.ALIASES)
    for alias in infocmd.ALIASES:
        assert infocmd.find(alias)


def test_entries_are_complete_and_cross_links_resolve():
    for e in infocmd.ENTRIES:
        assert e.summary and e.when and e.steps and e.changes and e.examples, e.name
        assert e.group in infocmd.GROUP_ORDER, e.name
        for ref in e.see:
            assert infocmd.find(ref), f"{e.name} -> {ref}"
        for example in e.examples:
            command = example.split("./bantusehat ", 1)[1].split()[0]
            assert command in CLI["DISPATCH"], example


def test_names_are_unique():
    names = [e.name for e in infocmd.ENTRIES]
    assert len(names) == len(set(names))


@pytest.mark.parametrize("query, expect", [
    ("setup prod", "Setup jalur C"),
    ("SETUP   PROD", "Setup jalur C"),
    ("setup gemini", "Isi/ganti satu layanan"),
    ("keys remove", "Kelola satu kunci AI"),
    ("check", "Cek produksi"),
    ("run", "Jalur B"),
])
def test_lookup(query, expect):
    code, text = _run(query.split())
    assert code == 0 and expect in text


def test_sub_targets_of_multi_mode_commands_have_dedicated_entries():
    """``dev`` dan ``test`` sama-sama meneruskan target (api/web, atau backend/web/mobile) ke fungsi
    yang sama; keduanya harus punya entri ``info`` sendiri, bukan hanya ditemukan lewat entri induk,
    supaya indeks (``./bantusehat info`` tanpa argumen) tetap sejajar dengan ``./bantusehat help``."""
    names = {e.name for e in infocmd.ENTRIES}
    for name in ("dev web", "dev api", "test backend", "test web", "test mobile"):
        assert name in names, name


def test_index_lists_every_multi_word_help_row():
    """Setiap baris ``help`` yang menyebut target (bukan hanya opsi ``--flag``) harus muncul
    persis di indeks ``info`` juga, agar dua daftar perintah ini tidak pernah bercerai lagi."""
    _, index_text = _run([])
    for _, rows in CLI["HELP_GROUPS"]:
        for name, _ in rows:
            if "--" in name or "[" in name or "<" in name or "|" in name:
                continue
            assert name in index_text, name


def test_group_prefix_shows_all_its_subcommands():
    _, text = _run(["db"])
    assert all(t in text for t in ("Terapkan migrasi", "Isi data awal", "Hitung baris"))


def test_entry_shows_every_section():
    _, text = _run(["up"])
    for section in ("Kapan dipakai", "Yang dibutuhkan", "Yang terjadi", "Yang diubah", "Opsi", "Contoh", "Lihat juga"):
        assert section in text


def test_index_and_all():
    code, text = _run([])
    assert code == 0 and "Pilih jalur dulu" in text and "setup prod" in text
    code, text = _run(["semua"])
    assert code == 0 and text.count("Yang terjadi") == len(infocmd.ENTRIES)


def test_unknown_command_fails_with_suggestion():
    code, text = _run(["stauts"])
    assert code == 1 and "info status" in text
