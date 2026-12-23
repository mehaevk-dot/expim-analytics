-- Расходы и списания агрегируем независимо: соединение по строкам удвоило бы суммы.
WITH period AS (
    SELECT s.id, s.day, l.product, l.market, s.qty, s.price, s.qty * s.price AS revenue
    FROM sales s JOIN listings l ON l.id = s.listing
    WHERE s.demo = :demo AND s.day BETWEEN :start AND :end
), costs AS (
    SELECT a.sale, SUM(a.qty * r.price) AS cost
    FROM allocations a JOIN receipts r ON r.id = a.receipt
    JOIN period p ON p.id = a.sale
    GROUP BY a.sale
), fees AS (
    SELECT e.sale,
      SUM(CASE WHEN e.kind = 'fee' THEN e.amount ELSE 0 END) AS fee,
      SUM(CASE WHEN e.kind = 'logistics' THEN e.amount ELSE 0 END) AS logistics,
      SUM(CASE WHEN e.kind = 'ads' THEN e.amount ELSE 0 END) AS ads,
      SUM(e.amount) AS expenses
    FROM expenses e JOIN period p ON p.id = e.sale GROUP BY e.sale
)
SELECT p.*, c.cost, f.fee, f.logistics, f.ads, f.expenses,
       p.revenue - c.cost - f.expenses AS profit
FROM period p JOIN costs c ON c.sale = p.id JOIN fees f ON f.sale = p.id
ORDER BY p.day, p.id
