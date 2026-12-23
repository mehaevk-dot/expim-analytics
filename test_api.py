import os
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app import create_app


@pytest.fixture()
def api(tmp_path):
    url = os.getenv("TEST_DATABASE_URL", f"sqlite:///{tmp_path}/test.db")
    with TestClient(create_app(url), headers={"X-Demo": str(uuid4())}) as client:
        yield client


def report(api, **params):
    response = api.get("/api/report", params=params)
    assert response.status_code == 200
    return response.json()


def add(api, **fields):
    data = {
        "kind": "sale",
        "product": "A",
        "day": "2026-12-08",
        "qty": 1,
        "price": 150000,
        "market": "WB",
    }
    return api.post("/api/operations", json=data | fields)


def test_split_lots_do_not_multiply_expenses(api):
    r = report(api)
    assert r["totals"] == {
        "revenue": 690000,
        "cost": 400000,
        "fee": 69000,
        "logistics": 27000,
        "ads": 33000,
        "expenses": 129000,
        "profit": 161000,
        "margin": 23.33,
        "qty": 5,
        "stock": 280000,
        "units": 4,
    }
    assert [s["profit"] for s in r["sales"]] == [65000, 20000, 76000]
    assert [p["price"] for p in r["sales"][0]["lots"]] == [80000, 100000]


def test_filter_keeps_earlier_fifo_and_ignores_future_sales(api):
    r = report(api, start="2026-12-06", end="2026-12-06")
    assert r["totals"]["profit"] == 20000
    assert r["totals"]["stock"] == 400000
    empty = report(api, start="2026-12-09")
    assert empty["totals"]["margin"] is None
    assert empty["totals"]["stock"] == 280000
    assert api.get("/api/report?start=2026-12-09&end=2026-12-02").status_code == 400


def test_backdated_purchase_reprices_sales_and_reset_is_private(api):
    assert add(
        api, kind="receipt", market=None, day="2026-12-02", price=90000
    ).is_success
    assert report(api)["sales"][0]["cost"] == 170000
    other = api.get("/api/report", headers={"X-Demo": str(uuid4())})
    assert other.json()["totals"]["profit"] == 161000
    assert api.post("/api/reset").is_success
    assert report(api)["totals"]["stock"] == 280000


def test_shortage_later_undoes_whole_operation(api):
    before = report(api)
    assert add(api, day="2026-12-04", qty=2).status_code == 400
    assert add(api, day="2026-11-30").status_code == 400
    assert report(api) == before


def test_cents_and_validation(api):
    for invalid in [
        {"qty": 0},
        {"price": -1},
        {"ads": -1},
        {"market": None},
        {"price": 4.5},
        {"day": "2026-02-30"},
        {"qty": True},
    ]:
        assert add(api, **invalid).status_code == 422
    assert add(api, price=150001, fee=2).is_success
    t = report(api)["totals"]
    assert (t["profit"], t["stock"]) == (210999, 180000)


def test_same_day_fifo_and_exact_depletion(api):
    for amount in [95000, 105000]:
        assert add(api, kind="receipt", market=None, price=amount).is_success
    assert add(api, qty=2, market="Ozon").is_success
    assert add(api).is_success
    r = report(api, start="2026-12-08")
    assert [s["cost"] for s in r["sales"]] == [195000, 105000]
    assert all(b["left"] == 0 for b in r["batches"] if b["product"] == "A")
    assert add(api).status_code == 400
    assert report(api, start="2026-12-08") == r
