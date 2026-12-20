from __future__ import annotations

from app.algorithms.srtf import SRTFAlgorithm
from tests.helpers import by_pid, gantt, run


def test_srtf_classic_preemption() -> None:
    result = run(
        SRTFAlgorithm(),
        [("P1", 0, 8), ("P2", 1, 4), ("P3", 2, 9), ("P4", 3, 5)],
    )
    assert gantt(result) == [
        ("P1", 0, 1),
        ("P2", 1, 5),
        ("P4", 5, 10),
        ("P1", 10, 17),
        ("P3", 17, 26),
    ]
    processes = by_pid(result)
    assert processes["P1"].completion_time == 17
    assert processes["P2"].completion_time == 5
    assert processes["P3"].completion_time == 26
    assert processes["P4"].completion_time == 10


def test_srtf_records_preemption_events() -> None:
    result = run(SRTFAlgorithm(), [("P1", 0, 7), ("P2", 2, 2)])
    assert gantt(result) == [("P1", 0, 2), ("P2", 2, 4), ("P1", 4, 9)]
    assert any(event.type == "process_preempt" for event in result.events)


def test_srtf_keeps_current_when_keys_equal() -> None:
    result = run(SRTFAlgorithm(), [("P1", 0, 5), ("P2", 2, 3)])
    assert gantt(result) == [("P1", 0, 5), ("P2", 5, 8)]
    assert not any(event.type == "process_preempt" for event in result.events)


def test_srtf_no_preemption_when_new_process_is_longer() -> None:
    result = run(SRTFAlgorithm(), [("P1", 0, 3), ("P2", 1, 5)])
    assert gantt(result) == [("P1", 0, 3), ("P2", 3, 8)]


def test_srtf_idle_before_first_arrival() -> None:
    result = run(SRTFAlgorithm(), [("P1", 3, 4), ("P2", 4, 2)])
    assert gantt(result) == [("IDLE", 0, 3), ("P1", 3, 4), ("P2", 4, 6), ("P1", 6, 9)]


def test_srtf_single_process() -> None:
    result = run(SRTFAlgorithm(), [("P1", 1, 3)])
    assert gantt(result) == [("IDLE", 0, 1), ("P1", 1, 4)]


def test_srtf_zero_burst() -> None:
    result = run(SRTFAlgorithm(), [("P1", 0, 0), ("P2", 1, 3)])
    assert gantt(result) == [("IDLE", 0, 1), ("P2", 1, 4)]
    assert by_pid(result)["P1"].completion_time == 0


def test_srtf_all_arrive_together() -> None:
    result = run(SRTFAlgorithm(), [("P1", 0, 5), ("P2", 0, 2), ("P3", 0, 4)])
    assert gantt(result) == [("P2", 0, 2), ("P3", 2, 6), ("P1", 6, 11)]
