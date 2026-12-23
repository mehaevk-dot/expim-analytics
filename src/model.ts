export type Product = "A" | "B";
export type Market = "Ozon" | "WB";
export type Lot = { id: number; day: string; qty: number; price: number };
export type Batch = Lot & { product: Product; left: number };
export type Money = {
  revenue: number;
  cost: number;
  fee: number;
  logistics: number;
  ads: number;
  expenses: number;
  profit: number;
  qty: number;
};
export type Sale = Lot &
  Money & { product: Product; market: Market; lots: Lot[] };
export type Report = {
  sales: Sale[];
  batches: Batch[];
  totals: Money & { margin: number | null; stock: number; units: number };
};
export type Period = { start: string; end: string };
export const names = { A: "Товар А", B: "Товар Б" };
export const channels = { Ozon: "Ozon", WB: "Wildberries" };
export const chargeNames = {
  fee: "Комиссия",
  logistics: "Логистика",
  ads: "Реклама",
};
export const charges = Object.keys(chargeNames) as (keyof typeof chargeNames)[];
export const money = (n: number) =>
  new Intl.NumberFormat("ru-RU", {
    minimumFractionDigits: n % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(n / 100) + " ₽";
export const pct = (n: number | null) =>
  n === null
    ? "—"
    : n.toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + "%";
export const date = (s: string) => s.split("-").reverse().join(".");
export const short = (s: string) =>
  new Date(s + "T12:00:00")
    .toLocaleDateString("ru-RU", { day: "numeric", month: "short" })
    .replace(".", "");
export const inPeriod = (s: string, p: Period) =>
  (!p.start || s >= p.start) && (!p.end || s <= p.end);
export const sum = (rows: Sale[], field: keyof Money) =>
  rows.reduce((a, b) => a + b[field], 0);
function sessionKey() {
  try {
    const key = localStorage.getItem("expim-demo") || crypto.randomUUID();
    localStorage.setItem("expim-demo", key);
    return key;
  } catch {
    return null;
  }
}
export const key = sessionKey();
export async function request(path: string, body?: object) {
  if (!key) throw new Error("Недоступно хранилище браузера");
  const res = await fetch("/api/" + path, {
    method: body ? "POST" : "GET",
    headers: { "X-Demo": key, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  if (!res.ok) {
    const msg = (await res.json().catch(() => ({}))).detail;
    throw new Error(
      typeof msg === "string" ? msg : "Проверьте дату, цены и количество.",
    );
  }
  return res.json();
}
