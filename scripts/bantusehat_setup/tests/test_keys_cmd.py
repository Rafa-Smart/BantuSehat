from pathlib import Path
import hashlib
import unittest
from types import SimpleNamespace

from bantusehat_setup import checks, keyscmd
from bantusehat_setup.wizard import UI


class Enc:
    is_configured = True

    def encrypt_text(self, text, aad=""):
        return f"ENC[{aad}]{text[::-1]}"

    def decrypt_text(self, token, aad=""):
        if not token.startswith(f"ENC[{aad}]"):
            raise ValueError("aad")
        return token[len(f"ENC[{aad}]"):][::-1]


class Store:
    def __init__(self, rows=None, dup=False):
        self.rows, self.dup, self.inserted, self.updates, self.deleted = rows or [], dup, [], [], []

    def list_keys(self):
        return self.rows

    def insert_key(self, *args):
        if self.dup:
            raise RuntimeError("409 duplicate key")
        self.inserted.append(args)

    def update_key(self, key_id, fields):
        self.updates.append((key_id, fields))

    def delete_key(self, key_id):
        self.deleted.append(key_id)


def row(i="abcdef123", provider="groq", status="active", secret="gsk_secret0001", cooldown=0.0):
    return SimpleNamespace(id=i, provider=provider, status=status, hint="…" + secret[-4:], label="x", failures=2,
                           cooldown_until=cooldown, ciphertext=Enc().encrypt_text(secret, aad=f"ai_provider_keys:{provider}"))


def valid(provider, key):
    return checks.CheckResult(checks.VALID, "ok")


def invalid(provider, key):
    return checks.CheckResult(checks.INVALID, "HTTP 401")


class KeysCmdTests(unittest.TestCase):
    def go(self, args, store=None, check=valid, secret="  gsk_abc 1234 ", ans="ya", encryptor=None):
        out = []
        ui = UI(out=out.append, ask=lambda p: ans, ask_secret=lambda p: secret, color=False)
        store = store or Store()
        code = keyscmd.run_keys(ui, args, store=store, encryptor=encryptor or Enc(), target="cloud",
                                check=check, ask_secret=lambda p: secret, clock=lambda: 1000.0)
        return code, "\n".join(out), store

    def test_add_encrypts_before_storing_and_never_prints_the_key(self):
        code, text, store = self.go(["add", "groq", "--label", "akun2"])
        self.assertEqual(code, 0)
        provider, token, key_hash, hint, label = store.inserted[0]
        self.assertEqual(provider, "groq")
        self.assertNotIn("gsk_abc1234", token)  # bukan plaintext
        self.assertEqual(key_hash, hashlib.sha256(b"gsk_abc1234").hexdigest())  # spasi dibuang
        self.assertEqual((hint, label), ("…1234", "akun2"))
        self.assertNotIn("gsk_abc", text)

    def test_add_rejected_key_is_not_stored_unless_forced(self):
        code, _, store = self.go(["add", "gemini"], check=invalid)
        self.assertEqual((code, store.inserted), (1, []))
        code, _, store = self.go(["add", "gemini", "--force"], check=invalid)
        self.assertEqual((code, len(store.inserted)), (0, 1))

    def test_add_requires_known_provider_and_encryption_key(self):
        self.assertEqual(self.go(["add", "openai"])[0], 1)
        bad = SimpleNamespace(is_configured=False)
        code, text, store = self.go(["add", "groq"], encryptor=bad)
        self.assertEqual((code, store.inserted), (1, []))
        self.assertIn("DATA_ENCRYPTION_KEY", text)

    def test_add_duplicate_is_harmless(self):
        code, text, _ = self.go(["add", "groq"], store=Store(dup=True))
        self.assertEqual(code, 0)
        self.assertIn("sudah ada", text)

    def test_list_shows_hint_status_and_cooldown_but_no_secret(self):
        code, text, _ = self.go(["list"], store=Store([row(cooldown=1060.0)]))
        self.assertEqual(code, 0)
        self.assertIn("…0001", text)
        self.assertIn("cooldown 60 dtk", text)
        self.assertNotIn("gsk_secret", text)

    def test_test_reactivates_invalid_key_that_now_passes(self):
        code, _, store = self.go(["test"], store=Store([row(status="invalid")]))
        self.assertEqual(code, 0)
        self.assertEqual(store.updates[0][1]["status"], "active")

    def test_test_marks_rejected_key_invalid_and_reports_undecryptable(self):
        code, _, store = self.go(["test"], store=Store([row()]), check=invalid)
        self.assertEqual((code, store.updates[0][1]), (1, {"status": "invalid"}))
        broken = row()
        broken.ciphertext = "garbage"
        code, text, _ = self.go(["test"], store=Store([broken]))
        self.assertEqual(code, 1)
        self.assertIn("tidak bisa didekripsi", text)

    def test_disable_enable_remove_use_unique_id_prefix(self):
        store = Store([row("aaa111"), row("bbb222")])
        self.assertEqual(self.go(["disable", "aaa"], store=store)[0], 0)
        self.assertEqual(store.updates[-1], ("aaa111", {"status": "disabled"}))
        self.assertEqual(self.go(["enable", "bbb"], store=store)[2].updates[-1][1]["status"], "active")
        self.assertEqual(self.go(["remove", "aaa"], store=store, ans="tidak")[2].deleted, [])
        self.assertEqual(self.go(["remove", "aaa"], store=store, ans="ya")[2].deleted, ["aaa111"])
        self.assertEqual(self.go(["disable", "zzz"], store=store)[0], 1)

    def test_fingerprint_matches_backend_pool(self):
        from app.application.services.ai_key_pool import key_fingerprint
        self.assertEqual(keyscmd.fingerprint("abc"), key_fingerprint("abc"))
        self.assertEqual(keyscmd.aad("groq"), __import__("app.infrastructure.ai.ai_keys", fromlist=["x"]).aad_for("groq"))


if __name__ == "__main__":
    unittest.main()


class StatusAiKeysTests(unittest.TestCase):
    def run_status(self, body):
        from bantusehat_setup import statuscmd
        out = []
        ui = UI(out=out.append, color=False)
        problems = statuscmd._ai_keys(ui, body)
        return problems, "\n".join(out)

    def test_old_backend_without_field_is_ignored(self):
        self.assertEqual(self.run_status(b'{"status":"ready"}'), (0, ""))
        self.assertEqual(self.run_status(b"not json")[0], 0)

    def test_undecryptable_and_missing_gemini_are_problems(self):
        problems, text = self.run_status(
            b'{"ai_keys":{"gemini":{"active":0,"cooling":0,"invalid":1,"undecryptable":0},'
            b'"groq":{"active":1,"cooling":0,"invalid":0,"undecryptable":2}}}')
        self.assertEqual(problems, 2)
        self.assertIn("DATA_ENCRYPTION_KEY", text)
        self.assertIn("embedding RAG mati", text)

    def test_healthy_counts_are_not_problems(self):
        problems, text = self.run_status(b'{"ai_keys":{"gemini":{"active":2,"cooling":1,"invalid":0,"undecryptable":0}}}')
        self.assertEqual(problems, 0)
        self.assertIn("2 aktif, 1 cooldown", text)


def test_store_problem_tells_connection_apart_from_missing_table():
    from bantusehat_setup.keyscmd import store_problem

    class ConnectError(Exception):
        pass

    assert "./bantusehat up" in store_problem(ConnectError("refused"), "Supabase lokal")
    assert "SUPABASE_URL" in store_problem(ConnectError("refused"), "abc.supabase.co")
    assert store_problem(RuntimeError("404 relation does not exist"), "Supabase lokal").endswith("./bantusehat db migrate")
    assert store_problem(RuntimeError("404"), "abc.supabase.co").endswith("db migrate --cloud")


def test_local_supabase_follows_the_published_port(monkeypatch):
    from bantusehat_setup import dbops
    monkeypatch.setenv("BANTUSEHAT_SUPABASE_PORT", "54400")
    assert dbops.local_supabase(Path(__file__).resolve().parents[3])[0] == "http://localhost:54400"
    monkeypatch.delenv("BANTUSEHAT_SUPABASE_PORT")
    assert dbops.local_supabase(Path(__file__).resolve().parents[3])[0] == "http://localhost:54321"
