"""Create frontend/public/.well-known/assetlinks.json for the Android app.

Usage: python scripts/make_assetlinks.py com.yourcompany.vignanai AA:BB:...:FF
The fingerprint is the SHA-256 of the *app signing key* shown in Play Console
(Test and release > App signing). Add the upload key too if you test locally.
"""
import json, re, sys
from pathlib import Path

if len(sys.argv) < 3:
    sys.exit(__doc__)
package, *prints = sys.argv[1:]
for p in prints:
    if not re.fullmatch(r"([0-9A-F]{2}:){31}[0-9A-F]{2}", p):
        sys.exit(f"Not a SHA-256 fingerprint: {p}")
out = Path(__file__).resolve().parents[1] / "frontend/public/.well-known/assetlinks.json"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps([{"relation": ["delegate_permission/common.handle_all_urls"], "target": {"namespace": "android_app", "package_name": package, "sha256_cert_fingerprints": prints}}], indent=2))
print("Wrote", out)
