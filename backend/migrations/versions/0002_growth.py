from alembic import op
import sqlalchemy as sa

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade():
    if "prices" in set(sa.inspect(op.get_bind()).get_table_names()):
        return
    op.create_table(
        "prices",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("day", sa.String(), nullable=False),
        sa.Column("state", sa.String()),
        sa.Column("district", sa.String()),
        sa.Column("market", sa.String(), nullable=False),
        sa.Column("commodity", sa.String(), nullable=False),
        sa.Column("variety", sa.String()),
        sa.Column("min_price", sa.Float()),
        sa.Column("max_price", sa.Float()),
        sa.Column("modal_price", sa.Float()),
        sa.Column("arrivals", sa.Float()),
        sa.Column("source", sa.String()),
        sa.Column("fetched", sa.String()),
        sa.UniqueConstraint("day", "market", "commodity", "variety", name="one_price"),
    )
    for column in ("day", "state", "district", "commodity"):
        op.create_index(op.f("ix_prices_" + column), "prices", [column])


def downgrade():
    op.drop_table("prices")
