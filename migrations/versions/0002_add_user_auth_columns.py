"""Thêm cột full_name, password_hash và created_at vào public.users cho tính năng đăng ký/đăng nhập."""

from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    """Bổ sung cột lưu thông tin xác thực tài khoản."""
    op.execute("""
        ALTER TABLE public.users
            ADD COLUMN IF NOT EXISTS full_name TEXT NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS password_hash TEXT,
            ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    """)


def downgrade() -> None:
    """Hoàn tác các cột xác thực khỏi public.users."""
    op.execute("""
        ALTER TABLE public.users
            DROP COLUMN IF EXISTS created_at,
            DROP COLUMN IF EXISTS password_hash,
            DROP COLUMN IF EXISTS full_name
    """)
