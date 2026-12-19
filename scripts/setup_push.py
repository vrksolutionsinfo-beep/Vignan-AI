"""Configure Web Push once without printing credentials or overwriting existing keys."""
import argparse
import os
from base64 import urlsafe_b64encode
from pathlib import Path

from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
from dotenv import dotenv_values
from email_validator import validate_email


def encode(data):
    return urlsafe_b64encode(data).decode("ascii").rstrip("=")


def configure(root: Path, contact: str):
    address = validate_email(contact, check_deliverability=False).ascii_email
    if not address or any(ch in address for ch in ("#", "?", "%", "'")):
        raise ValueError("Use an ASCII contact mailbox without URL delimiters")
    dest = root / ".env"
    for settings in (os.environ, dotenv_values(root.parent / ".env"), dotenv_values(dest)):
        if any(settings.get("VAPID_" + k) for k in ("PRIVATE_KEY", "PUBLIC_KEY", "SUBJECT")):
            raise ValueError("Existing Web Push configuration found. No changes made.")
    private = ec.generate_private_key(ec.SECP256R1())
    public = private.public_key().public_bytes(Encoding.X962, PublicFormat.UncompressedPoint)
    lines = [
        "",
        "VAPID_PRIVATE_KEY=" + encode(private.private_numbers().private_value.to_bytes(32, "big")),
        "VAPID_PUBLIC_KEY=" + encode(public),
        "VAPID_SUBJECT=mailto:" + address,
        "",
    ]
    with os.fdopen(os.open(dest, os.O_WRONLY | os.O_CREAT | os.O_APPEND, 0o600), "a", encoding="utf8") as stream:
        stream.write("\n".join(lines))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("contact", help="Operator contact email for push providers")
    try:
        configure(Path(__file__).resolve().parents[1], parser.parse_args().contact)
    except ValueError as exc:
        parser.error(str(exc))
    print("Push configured in v2/.env. Restart the API.")
