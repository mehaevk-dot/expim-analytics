import { useState } from "react";
import {
  AreaChart,
  Area,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  money,
  pct,
  charges,
  chargeNames,
  short,
  inPeriod,
  Period,
  Report,
} from "./model";

const palette = ["#574cf0", "#18b6a0", "#ffb345"];
function series({ sales, batches }: Report, p: Period, running: boolean) {
  const days = [...sales, ...batches.filter((b) => inPeriod(b.day, p))]
    .map((x) => x.day)
    .sort();
  if (!days.length) return [];
  const a = Date.parse(p.start || days[0]),
    z = Date.parse(p.end || days[days.length - 1]);
  const step = Math.max(1, Math.ceil(((z - a) / 86400000 + 1) / 45)) * 86400000;
  let revenue = 0,
    profit = 0,
    i = 0;
  const points = [];
  for (let t = a; t <= z; t += step) {
    const day = new Date(Math.min(t + step - 86400000, z))
      .toISOString()
      .slice(0, 10);
    if (!running) {
      revenue = 0;
      profit = 0;
    }
    while (i < sales.length && sales[i].day <= day) {
      revenue += sales[i].revenue;
      profit += sales[i++].profit;
    }
    points.push({ day, revenue, profit });
  }
  return points;
}
export default function Charts({
  report,
  period,
  details,
}: {
  report: Report;
  period: Period;
  details: () => void;
}) {
  const [running, set] = useState(true);
  const t = report.totals;
  const data = series(report, period, running);
  const ex = charges.map((k) => ({ name: chargeNames[k], value: t[k] }));
  return (
    <div className="charts">
      <section className="panel">
        <div className="row">
          <h2>Динамика продаж</h2>
          <select
            className="mode"
            aria-label="Режим графика"
            value={+running}
            onChange={(e) => set(!!+e.target.value)}
          >
            <option value="1">Накопительно</option>
            <option value="0">За интервал</option>
          </select>
        </div>
        <div className="legend">
          <span>
            <i />
            Выручка
          </span>
          <span>
            <i style={{ background: palette[1] }} />
            Прибыль
          </span>
        </div>
        <div className="plot">
          {!t.qty ? (
            <div className="empty">Нет продаж за период</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={data}
                margin={{ left: 0, right: 25, top: 10, bottom: 0 }}
              >
                <defs>
                  {palette.slice(0, 2).map((color, i) => (
                    <linearGradient
                      key={i}
                      id={"fill" + i}
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="0%" stopColor={color} stopOpacity={0.18} />
                      <stop offset="100%" stopColor={color} stopOpacity={0} />
                    </linearGradient>
                  ))}
                </defs>
                <CartesianGrid
                  vertical={false}
                  strokeDasharray="4 4"
                  stroke="#e6e8f1"
                />
                <XAxis
                  dataKey="day"
                  tickFormatter={short}
                  axisLine={false}
                  tickLine={false}
                  tickMargin={10}
                  minTickGap={15}
                />
                <YAxis
                  tickFormatter={(v) => money(v)}
                  width="auto"
                  axisLine={false}
                  tickLine={false}
                  tickMargin={8}
                />
                <Tooltip
                  formatter={(v) => money(Number(v))}
                  labelFormatter={(v) => short(String(v))}
                  contentStyle={{ borderRadius: 12 }}
                />

                {["revenue", "profit"].map((field, i) => (
                  <Area
                    key={field}
                    name={i ? "Прибыль" : "Выручка"}
                    type="linear"
                    dataKey={field}
                    stroke={palette[i]}
                    strokeWidth={2.8}
                    dot={{ r: 3.5, fill: "white", strokeWidth: 2 }}
                    fill={"url(#fill" + i + ")"}
                    isAnimationActive={false}
                  />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>
      <section className="panel expenses">
        <div className="row">
          <h2>Расходы площадок</h2>
          <button className="link" onClick={details}>
            Детали →
          </button>
        </div>
        <div className="breakdown">
          <div className="donut">
            <PieChart width={166} height={166}>
              <Pie
                data={t.expenses ? ex : [{ name: "Нет расходов", value: 1 }]}
                dataKey="value"
                innerRadius={60}
                outerRadius={80}
                startAngle={90}
                endAngle={-270}
                paddingAngle={2}
                cornerRadius={4}
                isAnimationActive={false}
              >
                {ex.map((v, i) => (
                  <Cell
                    key={v.name}
                    fill={t.expenses ? palette[i] : "#eceef6"}
                  />
                ))}
              </Pie>
            </PieChart>
            <div>
              <small>Всего</small>
              <strong>{money(t.expenses)}</strong>
            </div>
          </div>
          <div className="exp-list">
            {ex.map((v, i) => (
              <div key={i}>
                <span>
                  <i style={{ background: palette[i] }} />
                  {v.name}
                </span>
                <b>{money(v.value)}</b>
              </div>
            ))}
          </div>
        </div>
        <div className="row exp-share">
          <small>Доля расходов в выручке</small>
          <b>{pct(t.revenue ? (t.expenses * 100) / t.revenue : null)}</b>
        </div>
      </section>
    </div>
  );
}
