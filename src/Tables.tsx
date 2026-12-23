import { useState, ReactNode } from "react";
import { ChevronRight, Box } from "lucide-react";
import {
  Batch,
  Sale,
  Report,
  Period,
  inPeriod,
  chargeNames,
  charges,
  names,
  channels,
  date,
  sum,
  money,
  pct,
} from "./model";
import { Modal } from "./ui";

export type Detail = { title: string; sales?: Sale[]; batches?: Batch[] };
type Open = (detail: Detail) => void;
function Row({
  select,
  children,
}: {
  select: () => void;
  children: ReactNode;
}) {
  return (
    <tr
      onClick={select}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter") select();
      }}
    >
      {children}
      <td>
        <ChevronRight size={16} />
      </td>
    </tr>
  );
}
function Table({
  columns,
  children,
}: {
  columns: string[];
  children: ReactNode;
}) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {columns.map((x) => (
              <th key={x}>{x}</th>
            ))}
            <th />
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
function item(key: string) {
  return key === "B" || key === "A" ? (
    <span className={"badge " + key}>
      <Box size={16} />
      {names[key]}
    </span>
  ) : (
    <span className={"channel " + key}>
      {key === "WB" ? "Wildberries" : "Ozon"}
    </span>
  );
}
export function Economics({ report, open }: { report: Report; open: Open }) {
  const [mode, set] = useState(0);
  const market = mode === 1;
  const combined = mode === 2;
  const rows = report.sales;
  const groups = new Map<string, Sale[]>();
  for (const s of rows) {
    const key = combined
      ? names[s.product] + " · " + channels[s.market]
      : market
        ? channels[s.market]
        : names[s.product];
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(s);
  }
  return (
    <section className="panel tablebox">
      <div className="row">
        <h2>Экономика продаж</h2>
        <div className="switch">
          {["По товарам", "По площадкам", "Товар × площадка"].map((v, i) => (
            <button
              key={v}
              className={mode === i ? "active" : ""}
              onClick={() => set(i)}
            >
              {v}
            </button>
          ))}
        </div>
      </div>
      {!rows.length ? (
        <div className="empty">Нет продаж за период</div>
      ) : (
        <Table
          columns={[
            market ? "Площадка" : "Товар",
            ...(combined ? ["Площадка"] : []),
            "Продано",
            "Выручка",
            "Себестоимость",
            "Расходы",
            "Прибыль",
            "Маржа",
          ]}
        >
          {Array.from(groups).map(([title, sales]) => {
            const revenue = sum(sales, "revenue"),
              profit = sum(sales, "profit");
            return (
              <Row key={title} select={() => open({ title, sales })}>
                <td>{item(market ? sales[0].market : sales[0].product)}</td>
                {combined && <td>{item(sales[0].market)}</td>}
                <td>{sum(sales, "qty")} шт.</td>
                <td>{money(revenue)}</td>
                <td>{money(sum(sales, "cost"))}</td>
                <td>{money(sum(sales, "expenses"))}</td>
                <td>
                  <b>{money(profit)}</b>
                </td>
                <td>
                  <span className={profit >= 0 ? "positive" : "negative"}>
                    {pct((profit * 100) / revenue)}
                  </span>
                </td>
              </Row>
            );
          })}
        </Table>
      )}
    </section>
  );
}
export function Journal({
  report,
  period,
  open,
}: {
  report: Report;
  period: Period;
  open: Open;
}) {
  const rows = [
    ...report.sales,
    ...report.batches.filter((b) => inPeriod(b.day, period)),
  ].sort(
    (a, b) =>
      b.day.localeCompare(a.day) ||
      Number("market" in b) - Number("market" in a) ||
      b.id - a.id,
  );
  return (
    <section className="panel tablebox">
      <h2>Журнал операций</h2>
      {!rows.length ? (
        <div className="empty">Нет операций за период</div>
      ) : (
        <Table
          columns={[
            "Дата",
            "Операция",
            "Товар",
            "Площадка",
            "Кол-во",
            "Цена за шт.",
            "Сумма",
          ]}
        >
          {rows.map((x) => {
            const sold = "market" in x;
            const title = sold ? "Продажа" : "Поступление";
            return (
              <Row
                key={title + x.id}
                select={() =>
                  open(sold ? { title, sales: [x] } : { title, batches: [x] })
                }
              >
                <td>{date(x.day)}</td>
                <td>{title}</td>
                <td>{item(x.product)}</td>
                <td>{sold ? item(x.market) : "—"}</td>
                <td>{x.qty} шт.</td>
                <td>{money(x.price)}</td>
                <td>
                  <b>{money(x.qty * x.price)}</b>
                </td>
              </Row>
            );
          })}
        </Table>
      )}
    </section>
  );
}
export function Stock({ report, open }: { report: Report; open: Open }) {
  return (
    <section className="panel tablebox">
      <h2>Остатки на конец периода</h2>
      <p className="mt-2 text-slate-500">
        Все поступления с начала учёта · {report.totals.units} шт. на{" "}
        {money(report.totals.stock)}
      </p>
      {!report.batches.length ? (
        <div className="empty">Поступлений ещё нет</div>
      ) : (
        <Table
          columns={[
            "Товар",
            "Партия от",
            "Поступило",
            "Списано",
            "Остаток",
            "Цена за шт.",
            "Стоимость остатка",
          ]}
        >
          {report.batches.map((b) => (
            <Row
              key={b.id}
              select={() => open({ title: "Партия", batches: [b] })}
            >
              <td>{item(b.product)}</td>
              <td>
                {date(b.day)} · №{b.id}
              </td>
              <td>{b.qty}</td>
              <td>{b.qty - b.left}</td>
              <td>{b.left} шт.</td>
              <td>{money(b.price)}</td>
              <td>
                <b>{money(b.price * b.left)}</b>
              </td>
            </Row>
          ))}
        </Table>
      )}
    </section>
  );
}
export function Details({
  detail,
  close,
}: {
  detail: Detail;
  close: () => void;
}) {
  const { sales, batches, title } = detail;
  return (
    <Modal title={title} close={close}>
      {sales?.length === 0 && <p>Нет продаж за период</p>}
      {batches?.length === 0 && <p>Нет поступлений</p>}
      {sales?.map((s) => (
        <article key={s.id}>
          <div className="row">
            <b>
              {names[s.product]} · {channels[s.market]}
            </b>
            <small>{date(s.day)}</small>
          </div>
          <div className="row">
            <span>
              Продано: {s.qty} × {money(s.price)}
            </span>
            <b>{money(s.revenue)}</b>
          </div>
          <div className="fifo">
            <b>Себестоимость по FIFO</b>
            {s.lots.map((b) => (
              <div className="row" key={b.id}>
                <span>
                  №{b.id} · {date(b.day)} · {b.qty} × {money(b.price)}
                </span>
                <b>{money(b.qty * b.price)}</b>
              </div>
            ))}
          </div>
          {charges.map((k) => (
            <div className="row" key={k}>
              <span>{chargeNames[k]}</span>
              <b>{money(s[k])}</b>
            </div>
          ))}
          <hr />
          <b>Прибыль · маржа {pct((100 * s.profit) / s.revenue)}</b>
          <p>
            {money(s.revenue)} − {money(s.cost)} − {money(s.expenses)} ={" "}
            <b>{money(s.profit)}</b>
          </p>
        </article>
      ))}
      {batches?.map((b) => (
        <article key={b.id}>
          <div className="row">
            <b>{names[b.product]}</b>
            <small>
              №{b.id} · {date(b.day)}
            </small>
          </div>
          <div>
            Поступило: {b.qty} × {money(b.price)} = {money(b.qty * b.price)}
          </div>
          <div>Списано до конца периода: {b.qty - b.left} шт.</div>
          <b>
            Остаток: {b.left} шт. на {money(b.left * b.price)}
          </b>
        </article>
      ))}
    </Modal>
  );
}
