"""Lưu ảnh, tài liệu và quản lý vòng đời Campaign (tạo, xem, xóa mềm 7 ngày, khôi phục)."""

import logging
from datetime import UTC, datetime, timedelta
from pathlib import Path
from shutil import rmtree
from uuid import uuid4

from sqlalchemy import bindparam, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.engine import Connection

from src.config import get_settings
from src.models.schemas import CampaignCreate, CampaignRead, CompetitorInfo, UserRole
from src.services.database import get_postgres_engine

logger = logging.getLogger(__name__)
UPLOAD_ROOT = Path("data/uploads")
_SOFT_DELETE_RETENTION = timedelta(days=7)
# Bao gồm cột competitor_info để mọi thao tác tạo, liệt kê, đọc, xóa mềm và khôi phục đều đồng nhất.
_COLUMNS = (
    "id, user_id, product_name, description, image_urls, price, message, "
    "document_text, competitor_info, persona_ids, deleted_at"
)
_USER = text("SELECT role FROM public.users WHERE id = :user_id")
_PERSONAS = text("SELECT id FROM public.personas WHERE id IN :ids").bindparams(bindparam("ids", expanding=True))
_INSERT = text(f"""
    INSERT INTO public.campaigns (
        user_id, product_name, description, image_urls, price, message,
        document_text, competitor_info, persona_ids
    ) VALUES (
        :user_id, :product_name, :description, :image_urls, :price, :message,
        :document_text, :competitor_info, :persona_ids
    )
    RETURNING {_COLUMNS}
""").bindparams(bindparam("competitor_info", type_=JSONB))


class CampaignPersonasError(ValueError):
    """Danh sách Persona của Campaign có ID trùng hoặc chưa tồn tại."""


class CampaignUserNotFoundError(LookupError):
    """User của request không tồn tại."""


class CampaignRoleMismatchError(Exception):
    """Vai trò được khai báo không khớp với bản ghi user."""


class CampaignRestoreExpiredError(Exception):
    """Campaign đã quá thời hạn 7 ngày xóa mềm nên không thể khôi phục."""


def _check_references(connection: Connection, user_id: int, user_role: UserRole, persona_ids: list[int]) -> None:
    """Đối chiếu User và Persona bằng cùng kết nối sẽ ghi Campaign."""
    role = connection.execute(_USER, {"user_id": user_id}).scalar_one_or_none()
    if role is None:
        raise CampaignUserNotFoundError
    if role != user_role:
        raise CampaignRoleMismatchError

    found = set(connection.execute(_PERSONAS, {"ids": persona_ids}).scalars())
    if missing := set(persona_ids) - found:
        raise CampaignPersonasError(f"Persona không tồn tại: {sorted(missing)}.")


def save_campaign(
    *,
    user_id: int,
    user_role: UserRole,
    product_name: str,
    description: str | None,
    price: str,
    message: str,
    persona_ids: list[int],
    images: list[tuple[str, bytes]],
    document_text: str | None = None,
    competitor_info: CompetitorInfo | str | None = None,
) -> CampaignRead:
    """Lưu Campaign cùng ảnh, document_text và competitor_info đã được route kiểm tra."""
    if len(set(persona_ids)) != len(persona_ids):
        raise CampaignPersonasError("Mỗi Persona chỉ được chọn một lần.")

    folder = UPLOAD_ROOT / uuid4().hex
    paths = [folder / f"{index}{extension}" for index, (extension, _) in enumerate(images, start=1)]
    campaign = CampaignCreate(
        product_name=product_name,
        description=description,
        price=price,
        message=message,
        image_urls=[path.as_posix() for path in paths],
        document_text=document_text,
        competitor_info=competitor_info,
        persona_ids=persona_ids,
    )

    created_folder = False
    engine = get_postgres_engine(get_settings().database_url)
    try:
        with engine.begin() as connection:
            _check_references(connection, user_id, user_role, persona_ids)
            # model_dump() tự chuyển CompetitorInfo thành dict (hoặc giữ nguyên str/None) cho cột JSONB.
            values = campaign.model_dump()
            values["user_id"] = user_id
            row = connection.execute(_INSERT, values).mappings().one()
            saved = CampaignRead.model_validate(dict(row))

            # Transaction chỉ commit khi đã ghi đủ ảnh. Folder riêng dùng để dọn khi thất bại.
            folder.mkdir(parents=True)
            created_folder = True
            for path, (_, content) in zip(paths, images, strict=True):
                path.write_bytes(content)

        return saved
    except Exception:
        if created_folder:
            try:
                rmtree(folder)
            except OSError:
                logger.exception("Không dọn được ảnh của Campaign sau lỗi lưu.")
        raise


def list_campaigns(*, user_id: int, user_role: UserRole, include_deleted: bool = False) -> list[CampaignRead]:
    """Liệt kê Campaign thuộc user (hoặc toàn bộ nếu Admin), hỗ trợ lọc bản ghi xóa mềm trong 7 ngày."""
    is_admin = user_role == "admin"
    owner_filter = "" if is_admin else "AND user_id = :user_id"
    deleted_filter = (
        "AND (deleted_at IS NULL OR deleted_at >= now() - interval '7 days')"
        if include_deleted
        else "AND deleted_at IS NULL"
    )
    query = text(
        f"SELECT {_COLUMNS} FROM public.campaigns WHERE 1=1 {owner_filter} {deleted_filter} ORDER BY id DESC"
    )
    engine = get_postgres_engine(get_settings().database_url)
    with engine.connect() as conn:
        rows = conn.execute(query, {"user_id": user_id}).mappings()
        return [CampaignRead.model_validate(dict(row)) for row in rows]


def get_campaign(*, campaign_id: int, user_id: int, user_role: UserRole) -> CampaignRead | None:
    """Lấy chi tiết Campaign theo quyền sở hữu (bao gồm cả trạng thái deleted_at để hiển thị nút khôi phục)."""
    is_admin = user_role == "admin"
    owner_filter = "" if is_admin else "AND user_id = :user_id"
    query = text(f"SELECT {_COLUMNS} FROM public.campaigns WHERE id = :id {owner_filter}")
    engine = get_postgres_engine(get_settings().database_url)
    with engine.connect() as conn:
        row = conn.execute(query, {"id": campaign_id, "user_id": user_id}).mappings().one_or_none()
        return CampaignRead.model_validate(dict(row)) if row is not None else None


def soft_delete_campaign(*, campaign_id: int, user_id: int, user_role: UserRole) -> CampaignRead | None:
    """Đánh dấu xóa mềm Campaign (lưu deleted_at để cho phép khôi phục trong 7 ngày)."""
    is_admin = user_role == "admin"
    owner_filter = "" if is_admin else "AND user_id = :user_id"
    query = text(
        f"UPDATE public.campaigns SET deleted_at = COALESCE(deleted_at, now()) "
        f"WHERE id = :id {owner_filter} RETURNING {_COLUMNS}"
    )
    engine = get_postgres_engine(get_settings().database_url)
    with engine.begin() as conn:
        row = conn.execute(query, {"id": campaign_id, "user_id": user_id}).mappings().one_or_none()
        return CampaignRead.model_validate(dict(row)) if row is not None else None


def restore_campaign(*, campaign_id: int, user_id: int, user_role: UserRole) -> CampaignRead | None:
    """Khôi phục Campaign đã xóa mềm nếu vẫn trong thời hạn 7 ngày."""
    is_admin = user_role == "admin"
    owner_filter = "" if is_admin else "AND user_id = :user_id"
    engine = get_postgres_engine(get_settings().database_url)
    with engine.begin() as conn:
        existing = (
            conn.execute(
                text(f"SELECT {_COLUMNS} FROM public.campaigns WHERE id = :id {owner_filter} FOR UPDATE"),
                {"id": campaign_id, "user_id": user_id},
            )
            .mappings()
            .one_or_none()
        )
        if existing is None:
            return None

        deleted_at = existing["deleted_at"]
        if deleted_at is not None:
            if deleted_at.tzinfo is None:
                deleted_at = deleted_at.replace(tzinfo=UTC)
            if datetime.now(UTC) - deleted_at > _SOFT_DELETE_RETENTION:
                raise CampaignRestoreExpiredError("Campaign đã quá hạn 7 ngày xóa mềm, không thể khôi phục.")

        row = (
            conn.execute(
                text(f"UPDATE public.campaigns SET deleted_at = NULL WHERE id = :id RETURNING {_COLUMNS}"),
                {"id": campaign_id},
            )
            .mappings()
            .one()
        )
        return CampaignRead.model_validate(dict(row))
