"""Menjaga ./bantusehat tetap bisa dipakai dari klon baru di laptop mana pun."""
import os
import runpy
import socket
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SOURCE = "\n".join(  # perintah tinggal di cli_*.py; berkas utama hanya merangkai
    p.read_text(encoding="utf-8")
    for p in [ROOT / "bantusehat", *sorted((ROOT / "scripts/bantusehat_setup").glob("cli_*.py"))]
)
CLI = runpy.run_path(str(ROOT / "bantusehat"), run_name="bantusehat_under_test")


class BantusehatCliTests(unittest.TestCase):
    def test_every_dispatched_command_is_documented_in_help_and_vice_versa(self):
        documented = {name.split()[0] for _, rows in CLI["HELP_GROUPS"] for name, _ in rows}
        self.assertEqual(documented | {"help"}, set(CLI["DISPATCH"]))

    def test_old_command_names_still_work_through_aliases(self):
        resolve = CLI["resolve"]
        self.assertEqual(resolve(["run"]), ("dev", []))
        self.assertEqual(resolve(["run", "web"]), ("dev", ["web"]))
        self.assertEqual(resolve(["check"]), ("status", ["--prod"]))
        self.assertEqual(resolve(["wake"]), ("status", ["--prod", "--wake"]))
        # `seed` dulu selalu menulis ke Supabase di .env; kini tetap begitu, tetapi lewat konfirmasi.
        self.assertEqual(resolve(["seed", "knowledge"]), ("db", ["seed", "--cloud", "knowledge"]))
        self.assertEqual(resolve(["up", "--studio"]), ("up", ["--studio"]))

    def test_every_alias_points_at_a_real_command(self):
        for old, target in CLI["ALIASES"].items():
            self.assertIn(target[0], CLI["DISPATCH"], old)
            self.assertNotIn(old, CLI["DISPATCH"], f"{old} seharusnya alias, bukan perintah")

    def test_backend_url_is_not_hardcoded_in_commands(self):
        self.assertNotIn("hf.space", SOURCE)
        self.assertNotIn("huggingface.co/spaces", SOURCE)

    def test_every_dispatched_command_is_callable(self):
        self.assertTrue(all(callable(fn) for fn in CLI["DISPATCH"].values()))

    def test_backend_env_makes_app_and_scripts_importable(self):
        paths = CLI["_backend_env"]()["PYTHONPATH"].split(os.pathsep)
        self.assertEqual(paths, [str(ROOT / "backend"), str(ROOT)])

    def test_uvicorn_target_matches_how_the_container_runs_the_backend(self):
        self.assertNotIn("backend.app.main", SOURCE)
        self.assertIn('"app.main:app", "--app-dir", "backend"', SOURCE)

    def test_port_probe_detects_busy_and_free_ports(self):
        with socket.socket() as srv:
            srv.bind(("127.0.0.1", 0))
            srv.listen(1)
            self.assertTrue(CLI["_port_busy"](srv.getsockname()[1]))
        with socket.socket() as probe:
            probe.bind(("127.0.0.1", 0))
            free = probe.getsockname()[1]
        self.assertFalse(CLI["_port_busy"](free))

    def test_compose_port_precheck_covers_every_published_port_variable(self):
        compose = (ROOT / "docker-compose.yml").read_text(encoding="utf-8")
        import re
        published = set(re.findall(r"\$\{(BANTUSEHAT_[A-Z_]+_PORT):-", compose)) - {"BANTUSEHAT_STUDIO_PORT"}
        self.assertEqual({var for var, _, _ in CLI["_COMPOSE_PORTS"]}, published)

    def test_seed_uses_the_manifest_not_a_second_list(self):
        self.assertNotIn("SEED_SCRIPTS", SOURCE)

    def test_ci_and_cli_run_the_same_backend_test_targets(self):
        ci = (ROOT / ".github/workflows/ci.yml").read_text(encoding="utf-8")
        self.assertIn("backend/tests backend/tests/run_tests.py", ci)
        runner = (ROOT / "scripts/bantusehat_setup/testrun.py").read_text(encoding="utf-8")
        self.assertIn('"backend/tests", "backend/tests/run_tests.py"', runner)


if __name__ == "__main__":
    unittest.main()
