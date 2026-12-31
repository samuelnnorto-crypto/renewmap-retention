-- Amounts are integer cents. Input must include explicit zeros after activation.
WITH paid AS (
 SELECT account, month, cents,
        LAG(cents, 1, 0) OVER (PARTITION BY account ORDER BY month) AS prior,
        MIN(CASE WHEN cents>0 THEN month END) OVER (PARTITION BY account) AS first_month
 FROM snapshots
), history AS (
 SELECT *, cents-prior AS delta FROM paid
)
SELECT month AS m, SUM(prior) AS start,
       SUM(CASE WHEN first_month=month THEN cents ELSE 0 END) AS new,
       SUM(CASE WHEN prior>0 AND delta>0 THEN delta ELSE 0 END) AS expansion,
       SUM(CASE WHEN prior=0 AND first_month<month THEN cents ELSE 0 END) AS "return",
       SUM(CASE WHEN delta<0 AND cents>0 THEN delta ELSE 0 END) AS contraction,
       SUM(CASE WHEN prior>0 AND cents=0 THEN delta ELSE 0 END) AS churn,
       SUM(cents) AS end,
       SUM(prior>0) AS base, SUM(cents>0) AS active,
       SUM(prior>0 AND cents=0) AS lost
FROM history GROUP BY month ORDER BY month;
