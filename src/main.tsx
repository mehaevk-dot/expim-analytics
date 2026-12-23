import { lazy, Suspense, useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  ArrowLeftRight,
  Boxes,
  RotateCcw,
  CalendarDays,
  ChevronDown,
  Plus,
  Wallet,
  TrendingUp,
  Percent,
  ArrowUpRight,
  Package,
} from "lucide-react";
import { key, money, pct, Report, Period, request, date } from "./model";
import { Forms } from "./Forms";
import { Button } from "./ui";
import { Details, Detail, Economics, Journal, Stock } from "./Tables";
import "./style.css";

const Charts = lazy(() => import("./Charts"));
const pages = ["Обзор", "Операции", "Остатки"];
const icons = [LayoutDashboard, ArrowLeftRight, Boxes];
function App() {
  const [page, nav] = useState(0);
  const [period, set] = useState<Period>({ start: "", end: "" });
  const [report, show] = useState<Report>();
  const [err, fail] = useState("");
  const [msg, notify] = useState("");
  const [form, edit] = useState("");
  const [detail, open] = useState<Detail>();
  const latest = useRef(0);
  const refresh = async (p: Period, msg = "") => {
    const number = ++latest.current;
    edit("");
    show(undefined);
    set(p);
    fail("");
    const params = new URLSearchParams();
    if (p.start) params.set("start", p.start);
    if (p.end) params.set("end", p.end);
    try {
      const result = await request("report?" + params.toString());
      if (number !== latest.current) return;
      show(result);
      notify(msg);
    } catch {
      if (number === latest.current)
        fail("Не удалось загрузить отчёт. Проверьте соединение.");
    }
  };
  useEffect(() => {
    void refresh(period);
  }, []);
  useEffect(() => {
    const id = setTimeout(() => notify(""), 2600);
    return () => clearTimeout(id);
  }, [msg]);
  const { start, end } = period;
  const t = report?.totals;
  const range =
    start && end
      ? date(start) + " – " + date(end)
      : start
        ? "С " + date(start)
        : end
          ? "По " + date(end)
          : "Весь период";
  const cards = t
    ? [
        {
          title: "Выручка",
          value: money(t.revenue),
          hint: "Продано: " + t.qty + " шт.",
          Icon: Wallet,
        },
        {
          title: "Прибыль",
          value: money(t.profit),
          hint: "После списаний и расходов",
          Icon: TrendingUp,
        },
        {
          title: "Маржа",
          value: pct(t.margin),
          hint: "Себестоимость: " + money(t.cost),
          Icon: Percent,
        },
        {
          title: "Остатки",
          value: money(t.stock),
          hint: "На складе: " + t.units + " шт.",
          Icon: Package,
        },
      ]
    : [];
  return (
    <>
      <header>
        <div className="wrap top">
          <div className="brand">
            <svg width="35" height="35" viewBox="0 0 36 36" aria-hidden="true">
              <rect width="36" height="36" rx="10" fill="#5649ed" />
              <path
                fill="#fff"
                d="M8 9H29L25 13H8ZM8 16H25L21 20H8ZM8 23H22L18 27H8Z"
              />
            </svg>
            EXPIM
          </div>
          <nav>
            {pages.map((p, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={i}
                  aria-pressed={page === i}
                  onClick={() => nav(i)}
                >
                  <Icon size={18} />
                  {p}
                </button>
              );
            })}
          </nav>
          <div className="demo">
            <span />
            Демо-режим
            <Button
              variant="ghost"
              title="Сбросить демо"
              aria-label="Сбросить демо"
              onClick={() => edit("reset")}
            >
              <RotateCcw size={17} />
            </Button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="row heading">
          <h1>{page ? pages[page] : "Обзор бизнеса"}</h1>
          <div className="tools">
            <Button
              variant="outline"
              aria-label="Выбрать период"
              onClick={() => edit("period")}
            >
              <CalendarDays size={17} />
              {range}
              <ChevronDown size={15} />
            </Button>
            <Button onClick={() => edit("add")} disabled={!report}>
              <Plus size={18} />
              Добавить операцию
            </Button>
          </div>
        </div>
        {err ? (
          <div role="alert">
            {err}{" "}
            <button className="link" onClick={() => refresh(period)}>
              Повторить
            </button>
          </div>
        ) : !report ? (
          <div className="empty">Загрузка…</div>
        ) : page === 1 ? (
          <Journal report={report} period={period} open={open} />
        ) : page === 2 ? (
          <Stock report={report} open={open} />
        ) : (
          <>
            <div className="cards">
              {cards.map(({ title, value, hint, Icon }, i) => (
                <button
                  key={title}
                  className={"panel kpi k" + i}
                  onClick={() =>
                    open(
                      i === 3
                        ? { title, batches: report.batches }
                        : { title, sales: report.sales },
                    )
                  }
                >
                  <span className="row">
                    <span className="label">
                      <span>
                        <Icon size={18} />
                      </span>
                      {title}
                    </span>
                    <ArrowUpRight size={17} />
                  </span>
                  <strong>{value}</strong>
                  <small>{hint}</small>
                </button>
              ))}
            </div>
            <Suspense
              fallback={<div className="panel empty">Загрузка графиков…</div>}
            >
              <Charts
                report={report}
                period={period}
                details={() =>
                  open({ title: "Расходы площадок", sales: report.sales })
                }
              />
            </Suspense>
            <Economics report={report} open={open} />
          </>
        )}
      </main>
      {msg && (
        <div className="notice" role="status">
          {msg}
        </div>
      )}
      {form && (
        <Forms
          kind={form}
          close={() => edit("")}
          period={period}
          refresh={refresh}
        />
      )}
      {detail && <Details detail={detail} close={() => open(undefined)} />}
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  key ? (
    <App />
  ) : (
    <main className="wrap">
      <p role="alert">
        Разрешите хранение данных сайта и откройте страницу через HTTPS или
        localhost.
      </p>
    </main>
  ),
);
