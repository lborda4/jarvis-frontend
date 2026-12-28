# Revisión del contrato de devengados

Se comparan las estructuras proporcionadas con el formulario, la persistencia y los serializadores de frontend y backend. Esta revisión cubre campos y totales; no fija tasas laborales a partir de valores de ejemplo.

| Grupo | Campos del formulario | Estructura enviada |
| --- | --- | --- |
| Salario y auxilio de transporte | Días y valor | `worked_days`, `salary`, `transportation_allowance` como escalares |
| Viáticos salariales / no salariales | Solo valor | `salary_viatics`, `non_salary_viatics` como escalares |
| Siete tipos de horas extra y recargos | Jornada, horas, recargo y pago | `HEDs`, `HENs`, `HRNs`, `HEDDFs`, `HRDDFs`, `HENDFs`, `HRNDFs` |
| Vacaciones disfrutadas | Fechas, días no hábiles y pago | `common_vacation` con fechas, cantidad y pago |
| Vacaciones compensadas | Cantidad y pago | `paid_vacation`, sin fechas |
| Prima de servicios | Cantidad, pago y valor no salarial opcional | `service_bonus`, sin fechas |
| Cesantías | Pago, porcentaje e importe de intereses | `severance`, sin días ni fechas |
| Intereses de cesantías registrados por separado | Importe y porcentaje | Fila de `severance` con pago base cero |
| Incapacidades | Tipo del catálogo, fechas, cantidad y pago | `work_disabilities` |
| Maternidad / paternidad | Fechas, cantidad y pago | `maternity_leave`, admite rangos que abarcan varios meses |
| Licencia remunerada | Fechas, cantidad y pago | `paid_leave` |
| Licencia no remunerada | Fechas y cantidad | `non_paid_leave`, sin pago |
| Huelga legal | Fechas y días calculados | `legal_strike`, sin pago |
| Bonificaciones y otros conceptos | Valores y descripción cuando corresponde | Conservan sus estructuras documentadas en las revisiones anteriores |

La cantidad de una licencia o incapacidad puede ser menor que los días calendario de su rango; no se fuerza la igualdad. Se rechazan cantidades superiores al rango o fechas sin relación con el período. Las vacaciones disfrutadas conservan el descuento de días no hábiles. El formulario distingue las vacaciones compensadas de las disfrutadas.

Los totales incluyen `paymentNS` de prima e `interest_payment` de cesantías una sola vez. Licencias no remuneradas y huelga no agregan pagos. El resumen por empleado, el editor, el comprobante y los ajustes usan el mismo importe total por línea. El serializador de reemplazo reutiliza las estructuras del general para evitar filas duplicadas.

## Campo pendiente de confirmar

Los ejemplos de horas extra recibidos contienen `percentage` con valores como 25 y 75. La integración existente usa el ID del recargo que devuelve el catálogo de NextPyme. No se cambia esta interpretación sin confirmar si el proveedor espera la tasa o el identificador; las pruebas actuales conservan el uso del catálogo.

Requiere desplegar frontend y backend. No requiere migración SQL. Las pruebas usan datos locales y proveedores simulados; no envían nóminas reales.
