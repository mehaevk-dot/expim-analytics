from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    Date,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    UniqueConstraint,
)
from sqlalchemy import Column as C

metadata = MetaData()
demos = Table("demos", metadata, C("id", String(36), primary_key=True))
products = Table("products", metadata, C("code", String(1), primary_key=True))
listings = Table(
    "listings",
    metadata,
    C("id", Integer, primary_key=True),
    C("product", ForeignKey("products.code"), nullable=False),
    C("market", String, nullable=False),
    C("account", String, nullable=False),
    C("sku", String, nullable=False),
    UniqueConstraint("account", "market", "sku"),
)


def common():
    return [
        C("id", Integer, primary_key=True),
        C("demo", ForeignKey("demos.id"), index=True, nullable=False),
        C("day", Date, nullable=False),
        C("qty", Integer, nullable=False),
        C("price", BigInteger, nullable=False),
        CheckConstraint("qty > 0 AND price > 0"),
    ]


receipts = Table(
    "receipts",
    metadata,
    *common(),
    C("product", ForeignKey("products.code"), nullable=False),
)
sales = Table(
    "sales",
    metadata,
    *common(),
    C("listing", ForeignKey("listings.id"), nullable=False),
)
expenses = Table(
    "expenses",
    metadata,
    C("sale", ForeignKey("sales.id"), primary_key=True),
    C("kind", String, primary_key=True),
    C("amount", BigInteger, nullable=False),
    CheckConstraint("amount >= 0"),
)
allocations = Table(
    "allocations",
    metadata,
    C("sale", ForeignKey("sales.id"), primary_key=True),
    C("receipt", ForeignKey("receipts.id"), primary_key=True),
    C("qty", Integer, nullable=False),
    CheckConstraint("qty > 0"),
)
