"""CLI test chạy thử focus_group_graph với 3 persona từ data/seed_personas.json."""

from __future__ import annotations

import json
import struct
import sys
import zlib
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from src.agents.focus_group_graph import focus_group_graph, init_focus_group_state  # noqa: E402

SEED_PERSONAS_PATH = ROOT_DIR / "data" / "seed_personas.json"
SAMPLE_IMAGE_PATH = ROOT_DIR / "data" / "sample_thermos.png"


def _create_sample_thermos_png(path: Path) -> None:
    """Tạo ảnh PNG mẫu (200x200) vẽ hình bình giữ nhiệt đơn giản bằng pure Python."""
    if path.exists():
        return

    width, height = 200, 200
    rows = []
    for y in range(height):
        row = bytearray([0])  # filter type 0
        for x in range(width):
            # Nền xám sáng
            r, g, b = 242, 245, 248
            # Nắp bình (x: 75..125, y: 30..52) màu đen
            if 75 <= x <= 125 and 30 <= y <= 52:
                r, g, b = 30, 35, 42
                # Vòng LED xanh dương trên nắp
                if 85 <= x <= 115 and 38 <= y <= 44:
                    r, g, b = 56, 189, 248
            # Thân bình (x: 70..130, y: 53..170) màu xanh navy ánh kim
            elif 70 <= x <= 130 and 53 <= y <= 170:
                r, g, b = 28, 78, 128
                # Điểm nhấn highlight dọc thân bình
                if 80 <= x <= 88 and 60 <= y <= 162:
                    r, g, b = 70, 130, 185
            row.extend((r, g, b))
        rows.append(bytes(row))

    raw_data = b"".join(rows)

    def _chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack("!I", len(data)) + tag + data + struct.pack("!I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    ihdr = struct.pack("!IIBBBBB", width, height, 8, 2, 0, 0, 0)
    png_bytes = (
        b"\x89PNG\r\n\x1a\n"
        + _chunk(b"IHDR", ihdr)
        + _chunk(b"IDAT", zlib.compress(raw_data, level=6))
        + _chunk(b"IEND", b"")
    )
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(png_bytes)


def main() -> None:
    raw_personas = json.loads(SEED_PERSONAS_PATH.read_text(encoding="utf-8"))[:3]
    personas = []
    for idx, persona in enumerate(raw_personas, start=1):
        item = dict(persona)
        item["id"] = idx
        personas.append(item)

    _create_sample_thermos_png(SAMPLE_IMAGE_PATH)

    campaign = {
        "product_name": "Bình giữ nhiệt thông minh SmartFlask",
        "description": (
            "Bình giữ nhiệt inox 304 dung tích 500ml, có màn hình LED hiển thị nhiệt độ nước "
            "trên nắp và nhắc uống nước định kỳ."
        ),
        "price": "450.000đ",
        "message": "Giữ nhiệt chuẩn từng độ — Nhắc bạn uống nước mỗi ngày",
        "image_urls": [str(SAMPLE_IMAGE_PATH)],
    }

    state = init_focus_group_state(campaign=campaign, personas=personas, rounds=3)
    print("=== BẮT ĐẦU PHIÊN FOCUS GROUP (3 PERSONAS x 3 VÒNG) ===")
    for event in focus_group_graph.stream(state, stream_mode="updates"):
        if "persona_agent" in event:
            update = event["persona_agent"]
            if not update.get("messages"):
                continue
            msg = update["messages"][-1]
            token_used = update["token_used"]
            print(
                f"[Vòng {msg['round_number']}] [{msg['persona_name']}]: "
                f"{msg['content']} | Decision: {msg['decision']} | Emotion: {msg.get('emotion')} | Tổng token: {token_used}"
            )
    print("=== KẾT THÚC PHIÊN FOCUS GROUP ===")


if __name__ == "__main__":
    main()
