"""Add evaluation metadata introduced after the initial schema.

Revision ID: 8c1e9d2a4b7c
Revises: 37f5fc66075a
"""

from alembic import op
import sqlalchemy as sa


revision = "8c1e9d2a4b7c"
down_revision = "37f5fc66075a"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing = {column["name"] for column in inspector.get_columns("evaluations")}

    additions = [
        ("provider_name", sa.String(length=80), "'local-sentence-transformer'"),
        ("evaluation_version", sa.Integer(), "1"),
        ("confidence_level", sa.String(length=20), "'Medium'"),
        ("review_reasons", sa.JSON(), "'[]'"),
        ("question_version_snapshot", sa.JSON(), "'{}'"),
    ]
    for name, column_type, default in additions:
        if name not in existing:
            op.add_column(
                "evaluations",
                sa.Column(name, column_type, nullable=False, server_default=sa.text(default)),
            )

    existing_criteria = {column["name"] for column in inspector.get_columns("evaluation_criteria")}
    criteria_additions = [
        ("expected_concept", sa.Text()),
        ("award_explanation", sa.Text()),
        ("improvement_suggestion", sa.Text()),
    ]
    for name, column_type in criteria_additions:
        if name not in existing_criteria:
            op.add_column("evaluation_criteria", sa.Column(name, column_type, nullable=True))


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing = {column["name"] for column in inspector.get_columns("evaluations")}
    for name in [
        "question_version_snapshot",
        "review_reasons",
        "confidence_level",
        "evaluation_version",
        "provider_name",
    ]:
        if name in existing:
            op.drop_column("evaluations", name)

    existing_criteria = {column["name"] for column in inspector.get_columns("evaluation_criteria")}
    for name in ["improvement_suggestion", "award_explanation", "expected_concept"]:
        if name in existing_criteria:
            op.drop_column("evaluation_criteria", name)
