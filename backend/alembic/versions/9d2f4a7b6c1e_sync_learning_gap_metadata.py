"""Add learning-gap progress metadata introduced after the initial schema.

Revision ID: 9d2f4a7b6c1e
Revises: 8c1e9d2a4b7c
"""

from alembic import op
import sqlalchemy as sa


revision = "9d2f4a7b6c1e"
down_revision = "8c1e9d2a4b7c"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing = {column["name"] for column in inspector.get_columns("learning_gaps")}
    additions = [
        ("successful_attempts", sa.Integer(), "0"),
        ("incorrect_attempts", sa.Integer(), "1"),
        ("latest_performance", sa.Float(), "0.0"),
        ("historical_performance", sa.JSON(), "'[]'"),
        ("mastery_level", sa.String(length=30), "'Weak'"),
        ("last_attempted_at", sa.DateTime(timezone=True), None),
    ]
    for name, column_type, default in additions:
        if name not in existing:
            op.add_column(
                "learning_gaps",
                sa.Column(
                    name,
                    column_type,
                    nullable=default is None,
                    server_default=sa.text(default) if default is not None else None,
                ),
            )


def downgrade() -> None:
    bind = op.get_bind()
    existing = {column["name"] for column in sa.inspect(bind).get_columns("learning_gaps")}
    for name in [
        "last_attempted_at",
        "mastery_level",
        "historical_performance",
        "latest_performance",
        "incorrect_attempts",
        "successful_attempts",
    ]:
        if name in existing:
            op.drop_column("learning_gaps", name)
