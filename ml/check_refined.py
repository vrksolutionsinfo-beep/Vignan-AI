"""Compare candidates through the authenticated upload API. Never change the running bundle."""
import json, os, sys, shutil
from collections import Counter
from tempfile import TemporaryDirectory
from pathlib import Path
from refine_features import CACHE, DATA, ROOT, OUT, LABELS
import pyarrow.parquet as pq

def evaluate(crop,client,folder):
    import growth, rice
    target=CACHE/crop
    results=CACHE/(crop+"3") if os.getenv("CHECK_EXTENDED")=="1" else target
    for name in ["rice-features.onnx",crop.lower()+"-head.npz"]:
        shutil.copyfile(OUT/name,folder/name)
    shutil.copyfile(results/"head.npz",folder/(crop.lower()+"-v2.npz"))
    assert rice.refined(folder,crop)
    test=json.loads((DATA/crop/"test.json").read_text())
    extra=json.loads((target/"external.json").read_text())
    chosen={(f,int(i)):int(k) for f,i,k,_ in extra}
    sources={}
    for name in sorted({r[0] for r in extra}):
        offset=0
        for batch in pq.ParquetFile(DATA/(name+".parquet")).iter_batches(20,columns=["image"]):
            for j,v in enumerate(batch.column(0)):
                if (name,j+offset) in chosen:
                    sources[name,j+offset]=v.as_py()["bytes"]
            offset+=len(batch)
    new=[dict(file=f,row=i,actual=(LABELS[crop]+["unsupported"])[k]) for (f,i),k in chosen.items()]
    for suffix,items in [("test",test),("external",new)]:
        outcomes=[]
        for i,row in enumerate(items):
            if i%50==0:print(crop,suffix,i,flush=True)
            img=(DATA/crop/f"{i}.jpg").read_bytes() if suffix=="test" else sources[row["file"],row["row"]]
            response=client.post("/api/doctor/checks",data={"crop":crop},files={"images":("leaf.jpg",img,"image/jpeg")})
            label=None
            if response.status_code in (413,415,422):
                status="quality"
            else:
                assert response.status_code==200,response.text
                r=response.json()
                assert r["pilot"] and "dino" in r["model"] and r["reason"]!="model_unavailable",r
                assert not r.get("asked")
                label=r.get("label")
                status="abstain"
                if r["state"]=="result":
                    assert r["guidance"]["cultural_te"] and r["guidance"]["cultural_en"]
                    status="correct" if label==row["actual"] else "incorrect"
            outcomes.append({**row,"predicted":label,"outcome":status})
        print(crop,suffix,Counter(o["outcome"] for o in outcomes),flush=True)
        print(Counter((o["actual"],o["predicted"]) for o in outcomes if o["outcome"]=="incorrect"),flush=True)
        (results/(suffix+"-results.json")).write_text(json.dumps(outcomes,indent=1))

if __name__=="__main__":
    with TemporaryDirectory() as tmp:
        work=Path(tmp)
        os.environ.update(ARTIFACT_DIR=tmp,APP_ENV="development",FIELD_CROP_PILOT="1",
                          VAPID_PRIVATE_KEY="",DATA_GOV_IN_API_KEY="",SMTP_HOST="",
                          DATABASE_URL="sqlite:///"+(work/"refined.db").as_posix())
        sys.path.insert(0,str(ROOT/"backend"))
        from core import Base, engine, Session
        from test_app import account, farm
        import growth
        growth.PILOT=work
        shutil.copyfile(DATA/"dino.onnx",work/"dino-small.onnx")
        Base.metadata.create_all(engine)
        with account(Session,"pilotcheck") as client:
            assert client.put("/api/farm",json=farm).status_code==200
            for crop in sys.argv[1:]:
                evaluate(crop,client,work)
        engine.dispose()
