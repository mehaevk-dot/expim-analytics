import { FormEvent, useState } from "react";
import { Button, Modal } from "./ui";
import { chargeNames, charges, inPeriod, Period, request } from "./model";

type Props = {
  kind: string;
  period: Period;
  close: () => void;
  refresh: (period: Period, msg?: string) => void;
};
export function Forms({ kind, period, close, refresh }: Props) {
  const [sale, setSale] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const range = kind === "period",
    reset = kind === "reset";
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    const val = (k: string) => String(fields.get(k) || "");
    const cents = (k: string) => Math.round(Number(val(k)) * 100);
    setError("");
    if (range) {
      const start = val("start"),
        end = val("end");
      if (start && end && start > end)
        return setError("Начало периода позже окончания");
      return refresh({ start, end });
    }
    setPending(true);
    try {
      if (reset) {
        await request("reset", {});
        refresh({ start: "", end: "" }, "Исходные данные восстановлены");
      } else {
        const day = val("day");
        await request("operations", {
          day,
          kind: sale ? "sale" : "receipt",
          product: val("product"),
          qty: +val("qty"),
          price: cents("price"),
          ...(sale
            ? {
                market: val("market"),
                fee: cents("fee"),
                logistics: cents("logistics"),
                ads: cents("ads"),
              }
            : {}),
        });
        const message = sale ? "Продажа добавлена" : "Поступление добавлено";
        refresh(
          period,
          inPeriod(day, period) ? message : message + " вне выбранного периода",
        );
      }
    } catch (e) {
      setError((e as Error).message);
      setPending(false);
    }
  };
  return (
    <Modal
      title={
        range
          ? "Период отчёта"
          : reset
            ? "Восстановить демо?"
            : "Новая операция"
      }
      close={() => !pending && close()}
    >
      <form onSubmit={submit}>
        {range ? (
          <div className="pair">
            <label>
              С<input type="date" name="start" defaultValue={period.start} />
            </label>
            <label>
              По
              <input type="date" name="end" defaultValue={period.end} />
            </label>
          </div>
        ) : reset ? (
          <p>
            Добавленные в этом браузере операции будут удалены. Останутся три
            исходных поступления и три продажи.
          </p>
        ) : (
          <>
            <div className="switch">
              {["Продажа", "Поступление"].map((k, i) => (
                <button
                  type="button"
                  className={sale === (i === 0) ? "active" : ""}
                  key={i}
                  onClick={() => {
                    setSale(i === 0);
                    setError("");
                  }}
                >
                  {k}
                </button>
              ))}
            </div>
            <div className="pair">
              <label>
                Дата
                <input
                  type="date"
                  name="day"
                  required
                  defaultValue={period.end || "2026-12-08"}
                />
              </label>
              <label>
                Товар
                <select name="product">
                  <option value="A">Товар А</option>
                  <option value="B">Товар Б</option>
                </select>
              </label>
              <label>
                Количество, шт.
                <input
                  required
                  name="qty"
                  type="number"
                  min="1"
                  max="10000"
                  defaultValue="1"
                />
              </label>
              <label>
                Цена за шт., ₽
                <input
                  type="number"
                  name="price"
                  min="0.01"
                  max="1000000"
                  step="0.01"
                  required
                  placeholder="0,00"
                />
              </label>
            </div>
            {sale && (
              <>
                <label>
                  Площадка
                  <select name="market">
                    <option>Ozon</option>
                    <option value="WB">Wildberries</option>
                  </select>
                </label>
                <small>Расходы на всю продажу, ₽</small>
                <div className="pair charges">
                  {charges.map((k) => (
                    <label key={k}>
                      {chargeNames[k]}
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="1000000"
                        name={k}
                        placeholder="0"
                      />
                    </label>
                  ))}
                </div>
              </>
            )}
          </>
        )}
        {error && (
          <p className="text-red-700" role="alert">
            {error}
          </p>
        )}
        <div className="flex gap-2 justify-end mt-2">
          <Button
            variant="outline"
            type="button"
            disabled={pending}
            onClick={() => (range ? refresh({ start: "", end: "" }) : close())}
          >
            {range ? "Весь период" : "Отмена"}
          </Button>
          <Button type="submit" disabled={pending}>
            {range
              ? "Применить"
              : reset
                ? "Сбросить"
                : pending
                  ? "Сохранение…"
                  : "Сохранить"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
