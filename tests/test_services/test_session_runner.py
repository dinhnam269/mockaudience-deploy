"""Kiểm tra ranh giới retry, hạch toán token và việc đóng stream của BE-05."""

from unittest.mock import Mock

from src.services import session_runner


def test_budget_stops_after_rejected_attempt(monkeypatch):
    def events(*args, **kwargs):
        yield {"moderator": {}}
        yield {"persona_agent": {"retry_count": 1, "token_used": 20}}
        raise AssertionError("Worker đã gọi lượt tiếp theo sau khi hết ngân sách")

    monkeypatch.setattr(session_runner.focus_group_graph, "stream", events)
    record = Mock(side_effect=lambda session_id, tokens=0, message=None: tokens < 20)
    monkeypatch.setattr(session_runner, "_record_progress", record)
    session_runner._run_turns(1, {"personas": [{}, {}, {}], "rounds": 5})
    assert record.call_args.args == (1, 20, None)


def test_user_stop_before_first_node(monkeypatch):
    def events(*args, **kwargs):
        raise AssertionError("Phiên đã dừng trước khi model được gọi")
        yield

    monkeypatch.setattr(session_runner.focus_group_graph, "stream", events)
    monkeypatch.setattr(session_runner, "_record_progress", lambda _: False)
    session_runner._run_turns(1, {"personas": [{}], "rounds": 1})
