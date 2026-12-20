"""Replay held-out uploads through the full app using a temporary DB and photo store."""
from pathlib import Path
from tempfile import TemporaryDirectory
import json, os, sys, time
from collections import Counter

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT/"data/ml"
sys.path.insert(0,str(ROOT/"backend"))


def evaluate(crop, client):
    tests = json.loads((DATA/crop/"test.json").read_text())
    totals = Counter()
    details = {}
    outputs = []
    for i,test in enumerate(tests):
        raw=(DATA/crop/f"{i}.jpg").read_bytes()
        res=client.post("/api/doctor/checks", data={"crop":crop},
                        files={"images":("photo.jpg",raw,"image/jpeg")})
        actual=test["actual"]
        predicted=None
        if res.status_code in (413,415,422):
            outcome="quality"
        else:
            assert res.status_code==200,res.text
            d=res.json()
            assert d.get("pilot") and d["reason"]!="model_unavailable",d.get("reason")
            assert not d.get("asked")
            if d["state"]=="result":
                g=d["guidance"]
                assert g["cultural_te"] and g["cultural_en"] and g["name_te"] and not g["chemical"]
                predicted=d["label"]
                outcome="correct" if actual==predicted else "incorrect"
            else:
                outcome="abstain"
        totals[outcome]+=1
        details.setdefault(actual,Counter())[outcome]+=1
        outputs.append({**test,"predicted":predicted,"outcome":outcome})
    print(crop,totals,flush=True)
    (DATA/crop/"endpoint.json").write_text(json.dumps(outputs,indent=2))
    (DATA/crop/"summary.json").write_text(json.dumps({"total":totals,"labels":details},indent=2))


if __name__=="__main__":
    with TemporaryDirectory() as tmp:
        os.environ.update(ARTIFACT_DIR=tmp, APP_ENV="development", FIELD_CROP_PILOT="1",
                          VAPID_PRIVATE_KEY="",DATA_GOV_IN_API_KEY="",
                          DATABASE_URL="sqlite:///"+(Path(tmp)/"test.db").as_posix())
        from core import Base, engine, Session
        from test_app import account, farm
        Base.metadata.create_all(engine)
        with account(Session,"pilotcheck") as client:
            assert client.put("/api/farm",json=farm).status_code==200
            pending=sys.argv[1:] or ["Chilli","Cotton","Groundnut","Maize","Tomato"]
            until=time.monotonic()+1800
            while pending:
                for crop in pending.copy():
                    if (DATA/crop/"test.json").exists() and crop in client.get("/api/doctor/coverage").json()["pilots"]:
                        evaluate(crop,client)
                        pending.remove(crop)
                if time.monotonic()>until:
                    raise TimeoutError(pending)
                if pending:
                    time.sleep(5)
        engine.dispose()

