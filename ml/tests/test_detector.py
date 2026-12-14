from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["model"] == "IsolationForest"


def test_insufficient_training_data():
    res = client.post(
        "/anomaly/detect",
        json={
            "observations": [
                {"duration_ms": 120, "ttfb_ms": 80, "size_bytes": 512, "status_code": 200}
                for _ in range(4)
            ],
            "target": {"duration_ms": 130, "ttfb_ms": 85, "size_bytes": 512, "status_code": 200},
            "contamination": 0.05,
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "insufficient_data"
    assert data["prediction"] == "insufficient_data"
    assert data["is_anomaly"] is False
    assert data["anomaly_score"] is None


def test_detects_clear_latency_spike():
    baseline = [
        {
            "id": f"obs_{i}",
            "duration_ms": 95 + (i % 5) * 4,
            "ttfb_ms": 60 + (i % 3) * 3,
            "size_bytes": 1024,
            "status_code": 200,
        }
        for i in range(20)
    ]

    normal_res = client.post(
        "/anomaly/detect",
        json={
            "observations": baseline,
            "target": {"duration_ms": 102, "ttfb_ms": 63, "size_bytes": 1024, "status_code": 200},
            "contamination": 0.05,
        },
    )
    assert normal_res.status_code == 200
    assert normal_res.json()["is_anomaly"] is False

    spike_res = client.post(
        "/anomaly/detect",
        json={
            "observations": baseline,
            "target": {"duration_ms": 2850, "ttfb_ms": 2400, "size_bytes": 1024, "status_code": 200},
            "contamination": 0.05,
        },
    )
    assert spike_res.status_code == 200
    spike_data = spike_res.json()
    assert spike_data["status"] == "ok"
    assert spike_data["prediction"] == "anomalous"
    assert spike_data["is_anomaly"] is True
    assert spike_data["anomaly_score"] > 0.5


def test_analyze_series_flags_outlier():
    observations = [
        {"id": f"ok_{i}", "duration_ms": 100 + (i % 4) * 5, "ttfb_ms": 60, "size_bytes": 800, "status_code": 200}
        for i in range(15)
    ]
    observations.append(
        {"id": "spike_1", "duration_ms": 3400, "ttfb_ms": 3100, "size_bytes": 800, "status_code": 200}
    )

    res = client.post(
        "/anomaly/analyze-series",
        json={"observations": observations, "contamination": 0.08},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["anomaly_count"] >= 1
    spike_point = next(p for p in body["results"] if p["id"] == "spike_1")
    assert spike_point["is_anomaly"] is True


def test_rejects_negative_latency():
    res = client.post(
        "/anomaly/detect",
        json={
            "observations": [],
            "target": {"duration_ms": -5, "size_bytes": 100, "status_code": 200},
        },
    )
    assert res.status_code == 422

