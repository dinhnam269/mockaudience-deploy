"""Bổ sung industry_tags và source cho bảng public.personas để hỗ trợ 100 Persona Nemotron phân tầng theo ngành."""

from alembic import op

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None


def upgrade() -> None:
    """Thêm cột industry_tags TEXT[] và source TEXT cho public.personas."""
    op.execute("""
        ALTER TABLE public.personas
            ADD COLUMN IF NOT EXISTS industry_tags TEXT[] NOT NULL DEFAULT '{}',
            ADD COLUMN IF NOT EXISTS source TEXT
    """)


def downgrade() -> None:
    """Xóa cột industry_tags và source khỏi public.personas."""
    op.execute("""
        ALTER TABLE public.personas
            DROP COLUMN IF EXISTS source,
            DROP COLUMN IF EXISTS industry_tags
    """)
