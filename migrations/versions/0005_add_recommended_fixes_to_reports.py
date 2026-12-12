"""Bổ sung cột recommended_fixes JSONB cho bảng public.reports (Actionable Fix-It)."""

from alembic import op

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    """Thêm cột lưu danh sách gợi ý cải tiến Actionable Fix-It cho mỗi báo cáo."""
    op.execute("""
        ALTER TABLE public.reports
            ADD COLUMN IF NOT EXISTS recommended_fixes JSONB NOT NULL DEFAULT '[]'::jsonb
    """)


def downgrade() -> None:
    """Xóa cột recommended_fixes khỏi public.reports."""
    op.execute("""
        ALTER TABLE public.reports
            DROP COLUMN IF EXISTS recommended_fixes
    """)
