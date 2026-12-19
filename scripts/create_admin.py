import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from core import Base, engine, User, Session, hasher
from getpass import getpass
from pydantic import EmailStr, TypeAdapter

if __name__ == "__main__":
    Base.metadata.create_all(engine)
    with Session() as db:
        if db.query(User).filter_by(role="admin").first():
            raise SystemExit("Use Administration to grant further roles")
        address = str(TypeAdapter(EmailStr).validate_python(input("Email: "))).lower()
        if db.query(User).filter_by(email=address).first():
            raise SystemExit("Use an unregistered address")
        password = getpass("New administrator password: ")
        if len(password) < 12:
            raise SystemExit("Minimum 12 characters")
        db.add(
            User(
                name="Administrator",
                role="admin",
                email=address,
                password=hasher.hash(password),
            )
        )
        db.commit()
