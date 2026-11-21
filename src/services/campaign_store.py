"""Lưu ảnh và bản ghi Campaign cho luồng tạo chiến dịch."""

import logging
from pathlib import Path
from shutil import rmtree
from uuid import uuid4

from sqlalchemy import bindparam, text
from sqlalchemy.engine import Connection

from src.config import get_settings
from src.models.schemas import CampaignCreate, CampaignRead, UserRole
from src.services.database import get_postgres_engine

logger = logging.getLogger(__name__)
UPLOAD_ROOT = Path("data/uploads")
_USER = text("SELECT role FROM public.users WHERE id = :user_id")
_PERSONAS = text("SELECT id FROM public.personas WHERE id IN :ids").bindparams(bindparam("ids", expanding=True))
_INSERT = text("""
    INSERT INTO public.campaigns (
        user_id, product_name, description, image_urls, price, message, document_text, persona_ids
    ) VALUES (
        :user_id, :product_name, :description, :image_urls, :price, :message, :document_text, :persona_ids
    )
    RETURNING id, user_id, product_name, description, image_urls, price, message, document_text, persona_ids
""")


class CampaignPersonasError(ValueError):
    """Danh sách Persona của Campaign có ID trùng hoặc chưa tồn tại."""


class CampaignUserNotFoundError(LookupError):
    """User của request không tồn tại."""


class CampaignRoleMismatchError(Exception):
    """Vai trò được khai báo không khớp với bản ghi user."""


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
) -> CampaignRead:
    """Lưu Campaign cùng ảnh đã được route kiểm tra."""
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
        document_text=None,
        persona_ids=persona_ids,
    )

    created_folder = False
    engine = get_postgres_engine(get_settings().database_url)
    try:
        with engine.begin() as connection:
            _check_references(connection, user_id, user_role, persona_ids)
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
