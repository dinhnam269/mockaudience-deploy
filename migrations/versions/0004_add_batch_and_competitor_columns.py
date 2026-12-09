"""Bổ sung competitor_info cho campaigns và persona_ids/batch_id cho sessions (BE-10, BE-11)."""

from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    """Mở rộng schema cho chạy đa nhóm song song (6-15 Persona) và thông tin đối thủ."""
    # 1. Thêm cột JSONB lưu thông tin đối thủ cạnh tranh (chuỗi hoặc object CompetitorInfo).
    op.execute("""
        ALTER TABLE public.campaigns
            ADD COLUMN IF NOT EXISTS competitor_info JSONB
    """)

    # 2. Nới giới hạn persona_ids của Campaign lên 3..15 để FE nhận diện chiến dịch đa nhóm (>= 6).
    op.execute("ALTER TABLE public.campaigns DROP CONSTRAINT IF EXISTS campaigns_persona_ids_check")
    op.execute("""
        ALTER TABLE public.campaigns
            ADD CONSTRAINT campaigns_persona_ids_check CHECK (cardinality(persona_ids) BETWEEN 3 AND 15)
    """)

    # 3. Mỗi phiên con trong một đợt run-batch lưu nhóm 3..5 Persona riêng và mã batch_id chung.
    #    Các phiên đơn truyền thống giữ persona_ids = NULL và dùng lại campaigns.persona_ids.
    op.execute("""
        ALTER TABLE public.sessions
            ADD COLUMN IF NOT EXISTS persona_ids INTEGER[],
            ADD COLUMN IF NOT EXISTS batch_id TEXT
    """)
    op.execute("ALTER TABLE public.sessions DROP CONSTRAINT IF EXISTS sessions_persona_ids_check")
    op.execute("""
        ALTER TABLE public.sessions
            ADD CONSTRAINT sessions_persona_ids_check
            CHECK (persona_ids IS NULL OR cardinality(persona_ids) BETWEEN 3 AND 5)
    """)


def downgrade() -> None:
    """Hoàn tác các cột và ràng buộc của BE-10 & BE-11."""
    op.execute("ALTER TABLE public.sessions DROP CONSTRAINT IF EXISTS sessions_persona_ids_check")
    op.execute("""
        ALTER TABLE public.sessions
            DROP COLUMN IF EXISTS batch_id,
            DROP COLUMN IF EXISTS persona_ids
    """)
    op.execute("ALTER TABLE public.campaigns DROP CONSTRAINT IF EXISTS campaigns_persona_ids_check")
    # Cắt về tối đa 5 phần tử nếu có bản ghi > 5 trước khi khôi phục constraint cũ.
    op.execute("""
        UPDATE public.campaigns
        SET persona_ids = persona_ids[1:5]
        WHERE cardinality(persona_ids) > 5
    """)
    op.execute("""
        ALTER TABLE public.campaigns
            ADD CONSTRAINT campaigns_persona_ids_check CHECK (cardinality(persona_ids) BETWEEN 3 AND 5)
    """)
    op.execute("ALTER TABLE public.campaigns DROP COLUMN IF EXISTS competitor_info")
