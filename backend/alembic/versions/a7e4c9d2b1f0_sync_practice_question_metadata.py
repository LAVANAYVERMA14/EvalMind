"""Add practice-question metadata introduced after the initial schema.

Revision ID: a7e4c9d2b1f0
Revises: 9d2f4a7b6c1e
"""

from alembic import op
import sqlalchemy as sa


revision = "a7e4c9d2b1f0"
down_revision = "9d2f4a7b6c1e"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    existing = {column["name"] for column in sa.inspect(bind).get_columns("practice_questions")}
    if "difficulty" not in existing:
        op.add_column("practice_questions", sa.Column("difficulty", sa.String(length=20), nullable=False, server_default=sa.text("'Medium'")))
    if "example_text" not in existing:
        op.add_column("practice_questions", sa.Column("example_text", sa.Text(), nullable=False, server_default=sa.text("''")))


def downgrade() -> None:
    bind = op.get_bind()
    existing = {column["name"] for column in sa.inspect(bind).get_columns("practice_questions")}
    if "example_text" in existing:
        op.drop_column("practice_questions", "example_text")
    if "difficulty" in existing:
        op.drop_column("practice_questions", "difficulty")
