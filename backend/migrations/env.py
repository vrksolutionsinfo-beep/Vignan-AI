from pathlib import Path
import sys
from alembic import context
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from core import Base,engine
with engine.begin() as connection:
    context.configure(connection=connection,target_metadata=Base.metadata,render_as_batch=connection.dialect.name=="sqlite")
    with context.begin_transaction():
        context.run_migrations()
