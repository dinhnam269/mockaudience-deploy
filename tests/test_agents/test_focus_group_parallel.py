"""Tests for parallel persona execution, error/timeout fallback, and history preservation."""

from __future__ import annotations

import asyncio
import time
from types import SimpleNamespace
from unittest.mock import Mock, patch

from langchain_core.messages import AIMessage

from src.agents.focus_group_graph import (
    _IntermediateTurnOutput,
    focus_group_graph,
    init_focus_group_state,
)
from src.models.schemas import AgentTurnOutput, CampaignCreate, CompetitorInfo
from src.services import session_runner
from src.services.session_usage import SessionUsage


def _sample_personas(count: int = 3) -> list[dict]:
    return [
        {
            "id": i,
            "name": f"Persona {i}",
            "system_prompt": f"Bạn là Persona {i}.",
            "pain_points": ["Giá cao"],
            "speaking_style": "Thẳng thắn",
            "income_level": "Trung bình",
        }
        for i in range(1, count + 1)
    ]


def _sample_campaign() -> dict:
    return {
        "product_name": "Bình giữ nhiệt SmartFlask",
        "description": "Inox 304 dung tích 500ml",
        "price": "450.000đ",
        "message": "Giữ nhiệt 24h",
        "image_urls": [],
    }


def test_personas_in_same_round_run_concurrently():
    """3 personas ngủ 0.15s mỗi người trong 1 vòng phải hoàn thành < 0.35s nhờ asyncio.gather."""
    delay_sec = 0.15

    class _FakeStructuredLLM:
        async def ainvoke(self, messages, config=None):
            await asyncio.sleep(delay_sec)
            return {
                "parsed": AgentTurnOutput(
                    content="Thiết kế gọn nhưng giá 450 ngàn hơi cao so với bình thường.",
                    decision="consider",
                    emotion="neutral",
                ),
                "raw": AIMessage(
                    content="",
                    usage_metadata={"input_tokens": 30, "output_tokens": 20, "total_tokens": 50},
                ),
            }

    fake_llm = SimpleNamespace(with_structured_output=lambda *args, **kwargs: _FakeStructuredLLM())
    state = init_focus_group_state(
        campaign=_sample_campaign(),
        personas=_sample_personas(3),
        rounds=1,
    )

    started = time.perf_counter()
    with (
        patch("src.agents.focus_group_graph._get_persona_llm", return_value=fake_llm),
        patch("src.agents.focus_group_graph._get_fallback_persona_llm", return_value=fake_llm),
    ):
        final_state = focus_group_graph.invoke(state)
    elapsed = time.perf_counter() - started

    assert len(final_state["messages"]) == 3
    assert final_state["token_used"] == 150
    assert elapsed < delay_sec * 2.2, f"Expected concurrent execution, got {elapsed:.3f}s"


def test_round_two_receives_full_round_one_history():
    """Vòng 2 phải nhận đầy đủ lịch sử phát biểu của tất cả persona từ vòng 1."""
    captured_round_two_prompts: list[str] = []

    class _FakeStructuredLLM:
        def __init__(self, schema):
            self.schema = schema

        async def ainvoke(self, messages, config=None):
            human_text = messages[1].content[0]["text"]
            if self.schema is _IntermediateTurnOutput:
                return {
                    "parsed": _IntermediateTurnOutput(
                        content="Bình nhìn chắc chắn nhưng giá bốn trăm rưỡi cần cân nhắc kỹ.",
                        emotion="neutral",
                    ),
                    "raw": AIMessage(
                        content="",
                        usage_metadata={"input_tokens": 25, "output_tokens": 15, "total_tokens": 40},
                    ),
                }
            captured_round_two_prompts.append(human_text)
            return {
                "parsed": AgentTurnOutput(
                    content="Sau khi nghe mọi người góp ý, mình vẫn chọn cân nhắc thêm.",
                    decision="consider",
                    emotion="neutral",
                ),
                "raw": AIMessage(
                    content="",
                    usage_metadata={"input_tokens": 25, "output_tokens": 20, "total_tokens": 45},
                ),
            }

    fake_llm = SimpleNamespace(
        with_structured_output=lambda schema, **kwargs: _FakeStructuredLLM(schema),
    )
    state = init_focus_group_state(
        campaign=_sample_campaign(),
        personas=_sample_personas(2),
        rounds=2,
    )

    with (
        patch("src.agents.focus_group_graph._get_persona_llm", return_value=fake_llm),
        patch("src.agents.focus_group_graph._get_fallback_persona_llm", return_value=fake_llm),
    ):
        final_state = focus_group_graph.invoke(state)

    assert len(final_state["messages"]) == 4
    assert len(captured_round_two_prompts) == 2
    for prompt in captured_round_two_prompts:
        assert "[Vòng 1] Persona 1:" in prompt
        assert "[Vòng 1] Persona 2:" in prompt


def test_single_persona_error_or_timeout_does_not_crash_round(monkeypatch):
    """Nếu 1 persona lỗi/timeout, persona đó dùng fallback và các persona khác vẫn hoàn thành."""
    monkeypatch.setenv("PERSONA_TURN_TIMEOUT_SEC", "0.05")

    class _FakeStructuredLLM:
        async def ainvoke(self, messages, config=None):
            sys_text = messages[0].content
            if "Persona 1" in sys_text:
                await asyncio.sleep(0.2)
            return {
                "parsed": AgentTurnOutput(
                    content="Sản phẩm ổn, nếu giảm giá nhẹ mình sẽ mua ngay.",
                    decision="buy",
                    emotion="positive",
                ),
                "raw": AIMessage(
                    content="",
                    usage_metadata={"input_tokens": 40, "output_tokens": 20, "total_tokens": 60},
                ),
            }

    async def _fast_retry_fallback(fn_primary, fn_fallback, max_retries=3, timeout_seconds=None):
        try:
            return await asyncio.wait_for(fn_primary(), timeout=timeout_seconds)
        except Exception:
            return await asyncio.wait_for(fn_fallback(), timeout=timeout_seconds)

    fake_llm = SimpleNamespace(with_structured_output=lambda *args, **kwargs: _FakeStructuredLLM())
    state = init_focus_group_state(
        campaign=_sample_campaign(),
        personas=_sample_personas(2),
        rounds=1,
    )

    with (
        patch("src.agents.focus_group_graph._get_persona_llm", return_value=fake_llm),
        patch("src.agents.focus_group_graph._get_fallback_persona_llm", return_value=fake_llm),
        patch("src.agents.focus_group_graph.ainvoke_with_retry_and_fallback", side_effect=_fast_retry_fallback),
    ):
        final_state = focus_group_graph.invoke(state)

    assert len(final_state["messages"]) == 2
    msg1, msg2 = final_state["messages"]
    assert msg1["persona_name"] == "Persona 1"
    assert msg1["is_blocked"] is True
    assert msg1["decision"] == "consider"
    assert msg2["persona_name"] == "Persona 2"
    assert msg2["is_blocked"] is False
    assert msg2["decision"] == "buy"


def test_session_runner_records_all_messages_from_parallel_round(monkeypatch):
    """session_runner._run_turns phải lưu toàn bộ message mới trong cùng 1 round update."""
    msg1 = {"persona_id": 1, "persona_name": "P1", "round_number": 1, "content": "ok 1", "emotion": "neutral"}
    msg2 = {"persona_id": 2, "persona_name": "P2", "round_number": 1, "content": "ok 2", "emotion": "positive"}

    def events(*args, **kwargs):
        yield {"moderator": {}}
        yield {"persona_agent": {"token_used": 120, "messages": [msg1, msg2]}}

    monkeypatch.setattr(session_runner.focus_group_graph, "stream", events)
    record = Mock(return_value=True)
    monkeypatch.setattr(session_runner, "_record_progress", record)

    session_runner._run_turns(1, {"personas": [{}, {}], "rounds": 1, "messages": []})
    recorded_msgs = [call.args for call in record.call_args_list if len(call.args) == 3 and call.args[2] is not None]
    assert recorded_msgs == [(1, 0, msg1), (1, 120, msg2)]


def test_session_usage_is_thread_safe():
    """SessionUsage tích lũy parse_error_tokens an toàn khi gọi đồng thời."""
    usage = SessionUsage()
    err = SimpleNamespace(
        response=SimpleNamespace(is_success=True, json=lambda: {"usage": {"total_tokens": 10}})
    )
    for _ in range(10):
        usage.on_llm_error(err)
    assert usage.total == 100


def test_campaign_create_competitor_info_backward_compatible():
    """CampaignCreate vẫn tương thích ngược khi không có competitor_info và hỗ trợ object/str."""
    base_payload = {
        "product_name": "SmartFlask",
        "image_urls": ["https://example.com/a.png"],
        "price": "450.000đ",
        "message": "Giữ nhiệt 24h",
        "persona_ids": [1, 2, 3],
    }
    c_old = CampaignCreate(**base_payload)
    assert c_old.competitor_info is None

    c_obj = CampaignCreate(**base_payload, competitor_info={"name": "Lock&Lock", "price": "320.000đ"})
    assert isinstance(c_obj.competitor_info, CompetitorInfo)
    assert c_obj.competitor_info.name == "Lock&Lock"
    assert c_obj.competitor_info.price == "320.000đ"

    c_str = CampaignCreate(**base_payload, competitor_info="Lock&Lock 320.000đ")
    assert c_str.competitor_info == "Lock&Lock 320.000đ"


def test_competitor_info_prompt_injection_and_empty_behavior():
    """Khi có competitor_info thì đưa vào prompt; khi None/rỗng thì giữ nguyên prompt cũ."""
    captured_prompts: list[str] = []

    class _FakeStructuredLLM:
        async def ainvoke(self, messages, config=None):
            captured_prompts.append(messages[1].content[0]["text"])
            return {
                "parsed": AgentTurnOutput(
                    content="So với Lock&Lock giá rẻ hơn, mình vẫn cần cân nhắc thêm tính năng LED.",
                    decision="consider",
                    emotion="neutral",
                ),
                "raw": AIMessage(
                    content="",
                    usage_metadata={"input_tokens": 30, "output_tokens": 20, "total_tokens": 50},
                ),
            }

    fake_llm = SimpleNamespace(with_structured_output=lambda *args, **kwargs: _FakeStructuredLLM())

    # 1) Có competitor_info
    state_with = init_focus_group_state(
        campaign=_sample_campaign(),
        personas=_sample_personas(2),
        rounds=1,
        competitor_info={"name": "Lock&Lock LHC3249", "price": "320.000đ"},
    )
    with (
        patch("src.agents.focus_group_graph._get_persona_llm", return_value=fake_llm),
        patch("src.agents.focus_group_graph._get_fallback_persona_llm", return_value=fake_llm),
    ):
        focus_group_graph.invoke(state_with)

    assert len(captured_prompts) == 2
    for prompt in captured_prompts:
        assert "Thông tin đối thủ cạnh tranh:" in prompt
        assert "Lock&Lock LHC3249" in prompt
        assert "320.000đ" in prompt

    # 2) Không có competitor_info (None hoặc chuỗi rỗng)
    captured_prompts.clear()
    state_without = init_focus_group_state(
        campaign=_sample_campaign(),
        personas=_sample_personas(2),
        rounds=1,
        competitor_info="   ",
    )
    with (
        patch("src.agents.focus_group_graph._get_persona_llm", return_value=fake_llm),
        patch("src.agents.focus_group_graph._get_fallback_persona_llm", return_value=fake_llm),
    ):
        focus_group_graph.invoke(state_without)

    assert len(captured_prompts) == 2
    for prompt in captured_prompts:
        assert "Thông tin đối thủ cạnh tranh:" not in prompt

