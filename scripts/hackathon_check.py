"""Keyless demo rehearsal. All accounts, prices and photos live in a temporary directory."""
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import os
import sys

root = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/"backend"))


def rehearse():
    with TemporaryDirectory() as tmp:
        os.environ.update(APP_ENV="development", DATABASE_URL="sqlite:///"+(Path(tmp)/"demo.db").as_posix(),
                          ARTIFACT_DIR=tmp, RICE_PILOT="1",FIELD_CROP_PILOT="1",
                          ENABLE_WATSONX="0", DATA_GOV_IN_API_KEY="", SMTP_HOST="", VAPID_PRIVATE_KEY="")
        from core import Base, engine, Session
        from test_app import account, farm
        import growth
        Base.metadata.create_all(engine)
        growth.rain_soon = lambda user: None  # Simulate no network in this rehearsal.
        folder = root/"docs/crop-examples"
        examples=json.loads((folder/"examples.json").read_text(encoding="utf8"))
        examples["Rice"]=dict(image="brown_spot.jpg",actual="brown_spot")
        try:
            with account(Session,"rehearsal") as farmer, account(Session,"sampleadmin","admin") as admin:
                assert farmer.put("/api/farm",json=farm).is_success
                assert set(farmer.get("/api/doctor/coverage").json()["pilots"])==set(examples)
                for crop,d in examples.items():
                    photo=(growth.PILOT if crop=="Rice" else folder)/d["image"]
                    r=farmer.post("/api/doctor/checks",data={"crop":crop},
                                  files={"images":("leaf.jpg",photo.read_bytes(),"image/jpeg")})
                    r.raise_for_status()
                    result=r.json()
                    assert result["label"]==d["actual"] and not result.get("asked")
                    assert result["guidance"]["cultural_te"] and result["guidance"]["cultural_en"]
                    print(crop,result["model"],result["label"],flush=True)
                assert farmer.post("/api/ask",json={"text":"My last scan","lang":"en"}).json()["href"]=="/doctor"
                assert farmer.post("/api/calendar/field-checks",json={}).json()["added"]==3
                assert farmer.post("/api/ask",json={"text":"పనులు","lang":"te"}).json()["href"]=="/calendar"
                print("Assistant and follow-up calendar OK",flush=True)
                sheet=root/"docs/AP-market-HISTORICAL-July-2026.csv"
                prices=admin.post("/api/market/import",files={"sheet":(sheet.name,sheet.read_bytes(),"text/csv")})
                prices.raise_for_status()
                assert prices.json()["added"]==1029,prices.json()
                r=farmer.get("/api/market/prices?commodity=Groundnut").json()
                assert r["rows"] and r["stale"] and r["day"]=="2026-07-29",r
                print("Historical import and stale-price warning OK",flush=True)
        finally:
            engine.dispose()


if __name__=="__main__":
    if not __debug__:
        raise RuntimeError("Run without Python optimization so all checks execute.")
    rehearse()
