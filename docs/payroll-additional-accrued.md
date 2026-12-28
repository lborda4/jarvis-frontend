# Devengados adicionales de valor

El formulario y ambos serializadores usan las estructuras proporcionadas para estos conceptos. No solicitan días, fechas ni porcentajes.

| Concepto | Datos | Campo enviado |
| --- | --- | --- |
| Compensación ordinaria / extraordinaria | Valor del tipo elegido | Lista `compensations`, con ambos campos en un registro; el no ingresado queda en cero |
| Bonificación EPCTV | Pago salarial, pago no salarial, alimentación salarial y alimentación no salarial | Lista `epctv_bonuses` con cuatro valores independientes |
| Comisiones | Valor | Lista `commissions` con `commission` |
| Pagos a terceros devengados | Valor | Lista `third_party_payments` con `third_party_payment` |
| Anticipos devengados | Valor | Lista `advances` con `advance` |
| Dotación | Valor | Escalar `endowment` |
| Apoyo de sostenimiento | Valor | Escalar `sustenance_support` |
| Teletrabajo | Valor | Escalar `telecommuting` |
| Bonificación por retiro | Valor | Escalar `withdrawal_bonus`; admite el alias interno `retirement_bonus` |
| Indemnización | Valor | Escalar `compensation` |
| Reintegro devengado | Valor | Escalar `refund` |

`accrued_total` se calcula sumando los devengados. No se ofrece como concepto ni campo editable. EPCTV guarda sus cuatro componentes en `epctvPayments` y su suma en `amount`; el total suma `amount` una sola vez. Los registros históricos sin desglose deben completarse antes de guardar o enviar; no se duplica el valor ni se presume su clasificación.

Los escalares agregan los importes de sus alias y conceptos personalizados con precisión de centavos. Pagos a terceros, anticipos y reintegros se clasifican por la naturaleza de la línea, de modo que sus devengados y deducciones permanezcan separados.

Los conceptos nuevos aparecen en configuraciones anteriores conservando los que estén deshabilitados. Se usan los mismos campos al añadir, guardar y editar. Requiere desplegar frontend y backend; no necesita migración SQL.
