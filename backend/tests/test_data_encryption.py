"""Unit tests for application-level AEAD encryption and key rotation."""

import base64
import os
import sys
import unittest
from types import SimpleNamespace

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from app.core.encryption import DataEncryptor, EncryptionError


def _b64_key(byte_val: int) -> str:
    return base64.urlsafe_b64encode(bytes([byte_val]) * 32).decode("ascii")


class DataEncryptionTests(unittest.TestCase):
    def test_encrypt_decrypt_roundtrip_and_aad_binding(self):
        enc = DataEncryptor({"v1": bytes([1]) * 32}, active_key_id="v1")
        token = enc.encrypt_json({"full_name": "Budi", "nik": "3171000000000001"}, aad="profile:u1")
        self.assertTrue(token.startswith("enc:v1:"))
        self.assertNotIn("Budi", token)
        self.assertNotIn("3171000000000001", token)

        decoded = enc.decrypt_json(token, aad="profile:u1")
        self.assertEqual(decoded["full_name"], "Budi")
        self.assertEqual(decoded["nik"], "3171000000000001")

        with self.assertRaises(EncryptionError):
            enc.decrypt_json(token, aad="profile:u2")

    def test_key_rotation_decrypts_old_and_encrypts_with_active(self):
        old_enc = DataEncryptor({"v1": bytes([1]) * 32}, active_key_id="v1")
        old_token = old_enc.encrypt_text("Alergi Kacang", aad="soap:r1")

        rotated = DataEncryptor.from_settings(
            SimpleNamespace(
                DATA_ENCRYPTION_KEYS=f'{{"v1": "{_b64_key(1)}", "v2": "{_b64_key(2)}"}}',
                DATA_ENCRYPTION_ACTIVE_KEY_ID="v2",
                DATA_ENCRYPTION_KEY="",
            )
        )
        self.assertEqual(rotated.decrypt_text(old_token, aad="soap:r1"), "Alergi Kacang")
        new_token = rotated.encrypt_text("Alergi Kacang", aad="soap:r1")
        self.assertTrue(new_token.startswith("enc:v2:"))
        self.assertEqual(rotated.decrypt_text(new_token, aad="soap:r1"), "Alergi Kacang")

    def test_fail_closed_when_key_missing_or_tampered(self):
        unconfigured = DataEncryptor()
        with self.assertRaises(EncryptionError):
            unconfigured.encrypt_text("rahasia")

        enc = DataEncryptor({"v1": bytes([3]) * 32}, active_key_id="v1")
        token = enc.encrypt_text("data sensitif")
        wrong_key = DataEncryptor({"v2": bytes([4]) * 32}, active_key_id="v2")
        with self.assertRaises(EncryptionError):
            wrong_key.decrypt_text(token)

        tampered = token[:-4] + ("AAAA" if not token.endswith("AAAA") else "BBBB")
        with self.assertRaises(EncryptionError):
            enc.decrypt_text(tampered)
