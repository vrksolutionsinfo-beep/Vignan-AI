"""Evaluate real HTTP multipart uploads against a temporary database and storage."""
import io, json, os, sys, zipfile
from pathlib import Path
from tempfile import TemporaryDirectory
from collections import Counter
import pyarrow.parquet as pq
root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root/"backend"))
with TemporaryDirectory() as tmp:
    os.environ.update(ARTIFACT_DIR=tmp, APP_ENV="development", RICE_PILOT="1",
                      DATABASE_URL="sqlite:///"+(Path(tmp)/"test.db").as_posix())
    from core import Base, engine, Session
    from main import app
    from test_app import account, farm
    Base.metadata.create_all(engine)
    client = account(Session,"pilotdemo")
    assert client.put("/api/farm",json=farm).status_code==200
    data=root/"data/ml"
    pics=[r["image"]["bytes"] for r in pq.read_table(data/"rice-bd.parquet").to_pylist()]
    with zipfile.ZipFile(data/"uci-rice.zip") as archive:
        pics.extend(archive.read(n) for n in sorted(archive.namelist()) if n.lower().endswith(".jpg"))
    results=Counter()
    labels=Counter()
    sample={}
    for row in json.loads((data/"rice-test.json").read_text()):
        actual=row["actual"]
        i=row["index"]
        res=client.post("/api/doctor/checks",data={"crop":"వరి"}, files={"images":("leaf.jpg",pics[i],"image/jpeg")})
        if res.status_code==422:
            results["quality"]+=1
            continue
        assert res.status_code==200,res.text
        d=res.json()
        assert d.get("pilot") and d["reason"]!="model_unavailable"
        if d["state"]=="result":
            assert d["guidance"]["cultural_te"] and d["guidance"]["cultural_en"]
            outcome="correct" if actual==d["label"] else "incorrect"
            if outcome=="correct" and actual not in sample:
                sample[actual]=i
                (data/(actual+".jpg")).write_bytes(pics[i])
        else:
            outcome="abstain"
        labels[actual,outcome]+=1
        results[outcome]+=1
    print(results,labels,sample)
    engine.dispose()

