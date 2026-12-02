"""Thêm cột emotion cho messages, deleted_at cho campaigns và pending_interject cho sessions."""

from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    """Bổ sung cột emotion, soft-delete 7 ngày và câu hỏi chen giữa phiên."""
    op.execute("""
        ALTER TABLE public.messages
            ADD COLUMN IF NOT EXISTS emotion TEXT NOT NULL DEFAULT 'neutral'
            CHECK (emotion IN ('positive', 'neutral', 'negative'))
    """)
    op.execute("""
        ALTER TABLE public.campaigns
            ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ
    """)
    op.execute("""
        ALTER TABLE public.sessions
            ADD COLUMN IF NOT EXISTS pending_interject TEXT
    """)


def downgrade() -> None:
    """Hoàn tác các cột mới khỏi messages, campaigns và sessions."""
    op.execute("ALTER TABLE public.sessions DROP COLUMN IF EXISTS pending_interject")
    op.execute("ALTER TABLE public.campaigns DROP COLUMN IF EXISTS deleted_at")
    op.execute("ALTER TABLE public.messages DROP COLUMN IF EXISTS emotion")
