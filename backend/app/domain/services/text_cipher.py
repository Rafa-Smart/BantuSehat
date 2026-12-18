"""Port enkripsi teks untuk data yang tidak boleh disimpan polos (mis. nama grup SOAP)."""

from abc import ABC, abstractmethod


class TextCipherError(Exception):
    """Teks gagal dienkripsi atau didekripsi."""


class BaseTextCipher(ABC):
    @property
    @abstractmethod
    def is_configured(self) -> bool: ...

    @abstractmethod
    def seal(self, plaintext: str, aad: str) -> str: ...

    @abstractmethod
    def open(self, token: str, aad: str) -> str: ...
