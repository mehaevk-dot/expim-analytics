from collections import defaultdict, deque
from datetime import date
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

from fastapi import HTTPException
from sqlalchemy import Date, bindparam, delete, select, text

from schema import allocations, demos, expenses, listings, products, receipts, sales

REPORT = text(
    Path(__file__).with_name("report.sql").read_text(encoding="utf8")
).bindparams(bindparam("start", type_=Date), bindparam("end", type_=Date))
CHARGES = ("fee", "logistics", "ads")
SEED = [
    (1, "A", 1, 800),
    (3, "A", 3, 1000),
    (4, "B", 5, 600),
    (5, "A", 2, 1500, "Ozon", 300, 100, 150),
    (6, "A", 1, 1500, "WB", 150, 50, 100),
    (7, "B", 2, 1200, "Ozon", 240, 120, 80),
]


def catalogue(db):
    if db.scalar(select(products.c.code).limit(1)):
        return
    for product in ("A", "B"):
        db.execute(products.insert().values(code=product))
        for market in ("Ozon", "WB"):
            db.execute(
                listings.insert().values(
                    product=product,
                    market=market,
                    sku=f"{market}-{product}",
                    account="demo",
                )
            )


def insert(db, demo, day, product, qty, price, market=None, fee=0, logistics=0, ads=0):
    common = {"day": day, "qty": qty, "price": price, "demo": demo}
    if not market:
        return db.execute(
            receipts.insert().values(product=product, **common)
        ).inserted_primary_key[0]
    listing = db.scalar(
        select(listings.c.id).where(
            listings.c.market == market,
            listings.c.product == product,
            listings.c.account == "demo",
        )
    )
    sid = db.execute(
        sales.insert().values(listing=listing, **common)
    ).inserted_primary_key[0]
    db.execute(
        expenses.insert(),
        [
            {"sale": sid, "kind": k, "amount": v}
            for k, v in zip(CHARGES, (fee, logistics, ads))
        ],
    )
    return sid


def sale_ids(demo):
    return select(sales.c.id).where(sales.c.demo == demo)


def rebuild(db, demo):
    # Обе площадки расходуют один запас. Ранние продажи не могут брать из будущего.
    db.execute(delete(allocations).where(allocations.c.sale.in_(sale_ids(demo))))
    lots = defaultdict(deque)
    for r in db.execute(
        select(receipts)
        .where(receipts.c.demo == demo)
        .order_by(receipts.c.day, receipts.c.id)
    ):
        lots[r.product].append([r, r.qty])
    parts = []
    for s in db.execute(
        select(sales, listings.c.product)
        .join(listings)
        .where(sales.c.demo == demo)
        .order_by(sales.c.day, sales.c.id)
    ):
        pending = s.qty
        queue = lots[s.product]
        while pending:
            if not queue or queue[0][0].day > s.day:
                raise HTTPException(
                    400,
                    f"На {s.day:%d.%m.%Y} не хватает {pending} шт. "
                    "для продажи. Проверьте и последующие списания.",
                )
            batch, left = queue[0]
            take = min(pending, left)
            parts.append({"sale": s.id, "receipt": batch.id, "qty": take})
            pending -= take
            queue[0][1] -= take
            if not queue[0][1]:
                queue.popleft()
    if parts:
        db.execute(allocations.insert(), parts)


def reset(db, demo):
    for table in (allocations, expenses):
        db.execute(delete(table).where(table.c.sale.in_(sale_ids(demo))))
    for table in (sales, receipts):
        db.execute(delete(table).where(table.c.demo == demo))
    for day, product, qty, price, *rest in SEED:
        args = [rest[0], *(v * 100 for v in rest[1:])] if rest else []
        insert(db, demo, date(2026, 12, day), product, qty, price * 100, *args)
    rebuild(db, demo)


def prepare(db, demo):
    # Сериализация операций одного демо, включая два одновременных первых запроса.
    if db.dialect.name == "postgresql":
        db.execute(text("SELECT pg_advisory_xact_lock(hashtext(:key))"), {"key": demo})
    if not db.scalar(select(demos.c.id).where(demos.c.id == demo)):
        db.execute(demos.insert().values(id=demo))
        reset(db, demo)


def report(db, demo, start, end):
    if start > end:
        raise HTTPException(400, "Начальная дата позже конечной")
    rows = db.execute(REPORT, {"demo": demo, "start": start, "end": end}).mappings()
    # PostgreSQL расширяет SUM(bigint) до numeric. Возвращаем целые копейки.
    items = [
        {k: int(v) if isinstance(v, Decimal) else v for k, v in r.items()} for r in rows
    ]
    batches = {
        r.id: {
            "id": r.id,
            "product": r.product,
            "day": r.day,
            "qty": r.qty,
            "price": r.price,
            "left": r.qty,
        }
        for r in db.execute(
            select(receipts)
            .where(receipts.c.demo == demo, receipts.c.day <= end)
            .order_by(receipts.c.day, receipts.c.id)
        )
    }
    by_sale = defaultdict(list)
    for a in db.execute(
        select(allocations)
        .join(sales)
        .join(receipts, receipts.c.id == allocations.c.receipt)
        .where(sales.c.demo == demo, sales.c.day <= end)
        .order_by(receipts.c.day, receipts.c.id)
    ):
        b = batches[a.receipt]
        b["left"] -= a.qty
        by_sale[a.sale].append(
            {"day": b["day"], "price": b["price"], "qty": a.qty, "id": b["id"]}
        )
    for s in items:
        s["lots"] = by_sale[s["id"]]
    totals = {
        k: sum(s[k] for s in items)
        for k in ("revenue", "cost", *CHARGES, "expenses", "profit", "qty")
    }
    totals["stock"] = sum(b["left"] * b["price"] for b in batches.values())
    totals["units"] = sum(b["left"] for b in batches.values())
    totals["margin"] = (
        float(
            (Decimal(totals["profit"]) * 100 / totals["revenue"]).quantize(
                Decimal("0.01"), ROUND_HALF_UP
            )
        )
        if totals["revenue"]
        else None
    )
    return {"totals": totals, "sales": items, "batches": list(batches.values())}
