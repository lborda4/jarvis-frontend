-- Solo lectura: revisar el pago del pedido inicial del cliente reportado.
-- No revierte pagos, comisiones ni saldos.
SELECT c.id, c.name, c.nit, s.id AS sale_id, s.product_name,
       s.price_cop, s.paid_at, s.paid_by,
       u.name AS recorded_by_name, u.role AS recorded_by_role
FROM companies c
JOIN advisor_sales s ON s.company_id = c.id
LEFT JOIN users u ON u.id = s.paid_by
WHERE split_part(c.nit, '-', 1) = '901434121'
  AND s.operation_key = 'initial-JARVIS'
ORDER BY s.created_at, s.id;

SELECT c.id, activity.item AS recorded_payment
FROM companies c
CROSS JOIN LATERAL jsonb_array_elements(c.commercial_activity) activity(item)
WHERE split_part(c.nit, '-', 1) = '901434121'
  AND activity.item->>'kind' = 'PAYMENT';

SELECT b.id, b.status, b.kind, b.amount_cents,
       b.reported_at, b.paid_at, b.verified_by,
       b.payment_report->>'paidOn' AS reported_payment_date,
       b.payment_report->'receipt'->>'name' AS receipt_name
FROM billing_orders b
JOIN companies c ON c.id = b.company_id
WHERE split_part(c.nit, '-', 1) = '901434121'
ORDER BY b.created_at DESC;
