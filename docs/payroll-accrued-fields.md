# Campos de devengados

El editor sigue las estructuras compartidas para `bonuses`, `aid`, `legal_strike` y `other_concepts`.

| Concepto | Campos del formulario | Envío |
| --- | --- | --- |
| Bonificación salarial / no salarial | Valor | `bonuses`: valor en la propiedad del tipo elegido |
| Auxilio salarial / no salarial | Valor | `aid`: valor en la propiedad del tipo elegido |
| Huelga legal | Un rango de fechas y días calculados, sin valor de pago | `legal_strike`: `start_date`, `end_date`, `quantity` |
| Otros conceptos devengados | Valor salarial, valor no salarial y descripción | `other_concepts`: `salary_concept`, `non_salary_concept`, `description_concept` |

Los registros de valor usan internamente una unidad para mantener la estructura de `PayrollLine`; esa unidad no se pide al cliente ni se envía como días. El auxilio de transporte conserva sus días y su comportamiento independiente de `aid`.

Para otros devengados, `amount` contiene la suma de ambos valores y `nonSalaryAmount` conserva el desglose no salarial. Los totales suman el importe una sola vez. El formulario permite dejar uno de los valores en cero y requiere que el total sea positivo. La descripción se guarda en `description`; las descripciones antiguas almacenadas en `formula` se conservan al convertir la nómina a edición manual.

La huelga guarda un valor interno de cero y no incrementa los pagos. Los días se calculan de forma inclusiva desde el rango. Se valida que coincidan con las fechas y que estas pertenezcan al mes de la nómina.

Los nuevos conceptos se incluyen en configuraciones previas sin reactivar los que la empresa deshabilitó. Los snapshots históricos se amplían únicamente con los conceptos utilizados. Desplegar frontend y backend; no se requiere migración SQL.
