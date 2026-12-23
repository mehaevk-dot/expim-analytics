import os
from contextlib import asynccontextmanager
from datetime import date
from pathlib import Path
from typing import Annotated, Literal
from uuid import UUID

from fastapi import FastAPI, Header
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, model_validator
from sqlalchemy import create_engine

import ledger
from schema import metadata

Demo = Annotated[UUID, Header()]


class Operation(BaseModel, extra="forbid"):
    kind: Literal["sale", "receipt"]
    product: Literal["A", "B"]
    day: date
    qty: int = Field(strict=True, ge=1, le=10000)
    price: int = Field(strict=True, ge=1, le=100000000)
    market: Literal["Ozon", "WB"] | None = None
    fee: int = Field(strict=True, ge=0, le=100000000, default=0)
    logistics: int = Field(strict=True, ge=0, le=100000000, default=0)
    ads: int = Field(strict=True, ge=0, le=100000000, default=0)

    @model_validator(mode="after")
    def check_kind(self):
        if (self.kind == "sale") != bool(self.market):
            raise ValueError("Площадка нужна только для продажи")
        if not self.market and (self.fee or self.logistics or self.ads):
            raise ValueError("Расходы указываются только при продаже")
        return self


def create_app(url=None):
    engine = create_engine(url or os.environ["DATABASE_URL"], pool_pre_ping=True)

    @asynccontextmanager
    async def lifespan(_):
        metadata.create_all(engine)
        with engine.begin() as db:
            ledger.catalogue(db)
        yield
        engine.dispose()

    app = FastAPI(title="EXPIM Analytics", lifespan=lifespan)

    @app.get("/api/report")
    def report(x_demo: Demo, start: date = date.min, end: date = date.max):
        with engine.begin() as db:
            ledger.prepare(db, str(x_demo))
            return ledger.report(db, str(x_demo), start, end)

    @app.post("/api/operations", status_code=201)
    def add(op: Operation, x_demo: Demo):
        with engine.begin() as db:
            key = str(x_demo)
            ledger.prepare(db, key)
            row_id = ledger.insert(db, key, **op.model_dump(exclude={"kind"}))
            ledger.rebuild(db, key)
            return {"id": row_id}

    @app.post("/api/reset")
    def reset(x_demo: Demo):
        with engine.begin() as db:
            ledger.prepare(db, str(x_demo))
            ledger.reset(db, str(x_demo))
        return {"ok": True}

    dist = Path(__file__).with_name("dist")
    if dist.is_dir():
        app.mount("/", StaticFiles(directory=dist, html=True))
    return app
