"""Bổ sung cột created_at cho bảng public.sessions để sắp xếp và hiển thị lịch sử phiên."""

from alembic import op

revision = "0007"
down_revision = "0006"
branch_labels = None
depends_on = None


def upgrade() -> None:
    """Thêm cột created_at TIMESTAMPTZ mặc định now() cho public.sessions."""
    op.execute("""
        ALTER TABLE public.sessions
            ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    """)


def downgrade() -> None:
    """Xóa cột created_at khỏi public.sessions."""
    op.execute("""
        ALTER TABLE public.sessions
            DROP COLUMN IF EXISTS created_at
    """)
