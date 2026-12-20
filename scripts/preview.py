"""Start an isolated browser-test API, with no access to the live account database."""
import os,sys
from pathlib import Path
from tempfile import TemporaryDirectory
import uvicorn

root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/"backend"))
with TemporaryDirectory() as temp:
    os.environ["DATABASE_URL"]="sqlite:///"+(Path(temp)/"tests.db").as_posix()
    os.environ["VAPID_PRIVATE_KEY"]=""
    os.environ["ARTIFACT_DIR"]=temp
    os.environ["DATA_GOV_IN_API_KEY"]=""
    os.environ.update(APP_ENV="development",FIELD_CROP_PILOT="1",RICE_PILOT="1",SMTP_HOST="")
    from core import Base,engine,User,Session,hasher
    from main import app
    Base.metadata.create_all(engine)
    with Session() as db:
        for role in ("admin","disaster_officer"):
            db.add(User(email=role+"@example.com",role=role,name="Test "+role,password=hasher.hash(os.environ["VIGNAN_TEST_PASS"])))
        db.commit()
    uvicorn.run(app,port=8012,access_log=False)
