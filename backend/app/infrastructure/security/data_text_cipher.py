from app.core.encryption import DataEncryptor, EncryptionError
from app.domain.services.text_cipher import BaseTextCipher, TextCipherError


class DataTextCipher(BaseTextCipher):
    """Adaptor port BaseTextCipher ke DataEncryptor (AES-GCM dengan kunci aktif)."""

    def __init__(self, encryptor: DataEncryptor) -> None:
        self._encryptor = encryptor

    @property
    def is_configured(self) -> bool:
        return bool(self._encryptor.is_configured)

    def seal(self, plaintext: str, aad: str) -> str:
        try:
            return self._encryptor.encrypt_text(plaintext, aad=aad)
        except EncryptionError as exc:
            raise TextCipherError("gagal mengenkripsi teks") from exc

    def open(self, token: str, aad: str) -> str:
        try:
            return self._encryptor.decrypt_text(token, aad=aad)
        except EncryptionError as exc:
            raise TextCipherError("gagal mendekripsi teks") from exc
