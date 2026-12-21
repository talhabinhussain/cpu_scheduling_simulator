from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_endpoint() -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert "app" in body
    assert "version" in body


def test_algorithms_endpoint_lists_all_algorithms() -> None:
    response = client.get("/api/algorithms")
    assert response.status_code == 200
    algorithms = response.json()
    ids = {item["id"] for item in algorithms}
    assert ids == {"fcfs", "sjf", "srtf", "priority", "round_robin"}
    for item in algorithms:
        assert {
            "id",
            "name",
            "description",
            "requires_priority",
            "requires_time_quantum",
            "parameters",
        } <= set(item)


def test_simulate_fcfs_success() -> None:
    payload = {
        "algorithm": "fcfs",
        "processes": [
            {"pid": "P1", "arrival_time": 0, "burst_time": 5},
            {"pid": "P2", "arrival_time": 1, "burst_time": 3},
        ],
    }
    response = client.post("/api/simulate", json=payload)
    assert response.status_code == 200
    body = response.json()

    assert body["algorithm"]["id"] == "fcfs"
    assert body["gantt"] == [
        {"pid": "P1", "start": 0, "end": 5, "duration": 5},
        {"pid": "P2", "start": 5, "end": 8, "duration": 3},
    ]
    assert body["total_idle_time"] == 0
    assert body["averages"]["average_turnaround_time"] == 6.0
    assert body["averages"]["average_waiting_time"] == 2.0
    assert body["averages"]["cpu_utilization"] == 1.0
    assert body["summary"]["process_count"] == 2
    assert body["summary"]["total_burst_time"] == 8
    assert len(body["events"]) > 0
    assert set(body["processes"][0]) >= {
        "pid",
        "arrival_time",
        "burst_time",
        "start_time",
        "completion_time",
        "turnaround_time",
        "waiting_time",
        "response_time",
    }


def test_simulate_round_robin_success() -> None:
    payload = {
        "algorithm": "round_robin",
        "time_quantum": 2,
        "processes": [
            {"pid": "P1", "arrival_time": 0, "burst_time": 5},
            {"pid": "P2", "arrival_time": 1, "burst_time": 3},
        ],
    }
    response = client.post("/api/simulate", json=payload)
    assert response.status_code == 200
    body = response.json()
    assert body["algorithm"]["id"] == "round_robin"
    assert [segment["pid"] for segment in body["gantt"]] == ["P1", "P2", "P1", "P2", "P1"]


def test_simulate_priority_with_aging() -> None:
    payload = {
        "algorithm": "priority",
        "aging": {"enabled": True, "threshold": 2},
        "processes": [
            {"pid": "P1", "arrival_time": 0, "burst_time": 10, "priority": 0},
            {"pid": "P2", "arrival_time": 1, "burst_time": 1, "priority": 5},
            {"pid": "P3", "arrival_time": 9, "burst_time": 1, "priority": 4},
        ],
    }
    response = client.post("/api/simulate", json=payload)
    assert response.status_code == 200
    body = response.json()
    assert [segment["pid"] for segment in body["gantt"]] == ["P1", "P2", "P3"]


@pytest.mark.parametrize(
    "payload",
    [
        {"algorithm": "fcfs", "processes": []},
        {
            "algorithm": "fcfs",
            "processes": [
                {"pid": "P1", "arrival_time": 0, "burst_time": 2},
                {"pid": "P1", "arrival_time": 1, "burst_time": 2},
            ],
        },
        {"algorithm": "fcfs", "processes": [{"pid": "P1", "arrival_time": -1, "burst_time": 2}]},
        {"algorithm": "fcfs", "processes": [{"pid": "P1", "arrival_time": 0, "burst_time": -1}]},
        {
            "algorithm": "round_robin",
            "time_quantum": 0,
            "processes": [{"pid": "P1", "arrival_time": 0, "burst_time": 2}],
        },
        {
            "algorithm": "round_robin",
            "time_quantum": -2,
            "processes": [{"pid": "P1", "arrival_time": 0, "burst_time": 2}],
        },
    ],
)
def test_simulate_validation_errors(payload: dict) -> None:
    response = client.post("/api/simulate", json=payload)
    assert response.status_code == 422


def test_simulate_unknown_algorithm() -> None:
    payload = {
        "algorithm": "does_not_exist",
        "processes": [{"pid": "P1", "arrival_time": 0, "burst_time": 2}],
    }
    response = client.post("/api/simulate", json=payload)
    assert response.status_code == 400
    assert response.json()["code"] == "unknown_algorithm"


def test_simulate_missing_priority() -> None:
    payload = {
        "algorithm": "priority",
        "processes": [{"pid": "P1", "arrival_time": 0, "burst_time": 2}],
    }
    response = client.post("/api/simulate", json=payload)
    assert response.status_code == 400
    assert response.json()["code"] == "missing_priority"


def test_simulate_missing_time_quantum() -> None:
    payload = {
        "algorithm": "round_robin",
        "processes": [{"pid": "P1", "arrival_time": 0, "burst_time": 2}],
    }
    response = client.post("/api/simulate", json=payload)
    assert response.status_code == 400
    assert response.json()["code"] == "missing_time_quantum"


def test_simulate_supports_zero_burst() -> None:
    payload = {
        "algorithm": "fcfs",
        "processes": [
            {"pid": "P1", "arrival_time": 0, "burst_time": 0},
            {"pid": "P2", "arrival_time": 0, "burst_time": 2},
        ],
    }
    response = client.post("/api/simulate", json=payload)
    assert response.status_code == 200
    p1 = response.json()["processes"][0]
    assert p1["completion_time"] == 0
    assert p1["turnaround_time"] == 0
    assert p1["waiting_time"] == 0
    assert p1["response_time"] == 0


def test_simulate_event_timeline_is_sequenced_categorized_and_ordered() -> None:
    payload = {
        "algorithm": "srtf",
        "processes": [
            {"pid": "P1", "arrival_time": 0, "burst_time": 7},
            {"pid": "P2", "arrival_time": 2, "burst_time": 2},
        ],
    }
    response = client.post("/api/simulate", json=payload)
    assert response.status_code == 200
    events = response.json()["events"]

    assert events
    assert [event["sequence"] for event in events] == list(range(len(events)))
    assert [event["time"] for event in events] == sorted(event["time"] for event in events)
    assert all(event["category"] for event in events)
    assert {"data_structure", "scheduling", "execution", "preemption"} <= {
        event["category"] for event in events
    }


def test_simulate_is_deterministic_for_identical_requests() -> None:
    payload = {
        "algorithm": "priority",
        "aging": {"enabled": True, "threshold": 2},
        "processes": [
            {"pid": "P1", "arrival_time": 0, "burst_time": 10, "priority": 0},
            {"pid": "P2", "arrival_time": 1, "burst_time": 1, "priority": 5},
            {"pid": "P3", "arrival_time": 8, "burst_time": 1, "priority": 4},
            {"pid": "P4", "arrival_time": 9, "burst_time": 1, "priority": 3},
        ],
    }
    first = client.post("/api/simulate", json=payload)
    second = client.post("/api/simulate", json=payload)

    assert first.status_code == 200
    assert second.status_code == 200
    assert first.json() == second.json()


def test_simulate_all_zero_burst_returns_empty_gantt() -> None:
    payload = {
        "algorithm": "round_robin",
        "time_quantum": 2,
        "processes": [
            {"pid": "P1", "arrival_time": 0, "burst_time": 0},
            {"pid": "P2", "arrival_time": 3, "burst_time": 0},
        ],
    }
    response = client.post("/api/simulate", json=payload)
    assert response.status_code == 200
    body = response.json()

    assert body["gantt"] == []
    assert body["summary"]["total_burst_time"] == 0
    assert body["summary"]["total_time"] == 0
    assert [item["completion_time"] for item in body["processes"]] == [0, 3]


def test_simulate_rejects_non_positive_aging_threshold() -> None:
    payload = {
        "algorithm": "priority",
        "aging": {"enabled": True, "threshold": 0},
        "processes": [{"pid": "P1", "arrival_time": 0, "burst_time": 2, "priority": 1}],
    }
    response = client.post("/api/simulate", json=payload)
    assert response.status_code == 422
