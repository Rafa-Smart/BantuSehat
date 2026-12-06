"""Generate a VAPID key pair for WEB_PUSH_VAPID_* server secrets.

Writes the private key to an ignored local file. Never commit or print it.
"""

import base64
from pathlib import Path

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec


def main() -> None:
    private = ec.generate_private_key(ec.SECP256R1())
    private_pem = private.private_bytes(
        serialization.Encoding.PEM,
        serialization.PrivateFormat.PKCS8,
        serialization.NoEncryption(),
    )
    destination = Path(__file__).resolve().parents[1] / ".web-push-vapid-private.pem"
    destination.write_bytes(private_pem)
    destination.chmod(0o600)
    public = private.public_key().public_bytes(
        serialization.Encoding.X962,
        serialization.PublicFormat.UncompressedPoint,
    )
    public_key = base64.urlsafe_b64encode(public).rstrip(b"=").decode("ascii")
    print(f"WEB_PUSH_VAPID_PUBLIC_KEY={public_key}")
    print(f"WEB_PUSH_VAPID_PRIVATE_KEY_FILE={destination}")
    print("Set WEB_PUSH_VAPID_PRIVATE_KEY in the backend to the PEM file contents.")


if __name__ == "__main__":
    main()
