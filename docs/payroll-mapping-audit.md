# Auditoría de mapeos de nómina

Revisión: 2026-12-23. [Contrato de NextPyme](https://developers.nextpyme.plus/docs/casuistics/1).

Datos sintéticos; contrato y forma del JSON. No verifica XML, empresas ni transmisiones reales.

Se revisaron 48 conceptos del catálogo y 22 códigos adicionales. Backend del catálogo: 29 OK, 16 ERROR, 0 BLOQUEADO, 3 REVISAR.

El backend construye y transmite el JSON. El modo actual de validación del proveedor admite campos genéricos no documentados. Que un valor figure en el total no garantiza que DIAN reciba su desglose. La tabla comprueba la forma de cada concepto; no certifica aceptación DIAN.

## Bonificación no salarial

El código actual construye `accrued.bonuses[].non_salary_bonus` en ambos serializadores. Para explicar el incidente real hay que comparar `state.lines`, `transmissions[].request` y el XML del mismo documento. No se consultaron transmisiones reales.

## Inventario completo

| Concepto | Naturaleza | Destino esperado | Frontend | Backend | Hallazgo del backend |
| --- | --- | --- | --- | --- | --- |
| Salario básico (`salary`) | accrued | `accrued.salary` | ERROR | OK |  |
| Auxilio de transporte (`transportation_allowance`) | accrued | `accrued.transportation_allowance` | ERROR | OK |  |
| Comisiones (`commissions`) | accrued | `accrued.commissions` | OK | ERROR | accrued.commissions: debe ser una lista |
| Bonificación salarial (`salary_bonus`) | accrued | `accrued.bonuses` | OK | OK |  |
| Bonificación no salarial (`non_salary_bonus`) | accrued | `accrued.bonuses` | OK | OK |  |
| Viáticos salariales (`salary_viatics`) | accrued | `accrued.salary_viatics` | ERROR | OK |  |
| Viáticos no salariales (`non_salary_viatics`) | accrued | `accrued.non_salary_viatics` | ERROR | OK |  |
| Auxilio extralegal (`allowance`) | accrued | Clasificar | BLOQUEADO | REVISAR | Concepto sin clasificación inequívoca en el contrato |
| Viáticos (`travel`) | accrued | Clasificar | BLOQUEADO | REVISAR | Concepto sin clasificación inequívoca en el contrato |
| Hora extra diurna (`overtime_day`) | accrued | `accrued.HEDs` | OK | OK |  |
| Hora extra nocturna (`overtime_night`) | accrued | `accrued.HENs` | OK | OK |  |
| Recargo nocturno (`night_surcharge`) | accrued | `accrued.HRNs` | BLOQUEADO | ERROR | accrued.HRNs: falta el desglose |
| Recargo diurno dominical o festivo (`holiday_day`) | accrued | `accrued.HRDDFs` | BLOQUEADO | ERROR | accrued.HRDDFs: falta el desglose |
| Recargo nocturno dominical o festivo (`holiday_night`) | accrued | `accrued.HRNDFs` | BLOQUEADO | ERROR | accrued.HRNDFs: falta el desglose |
| Hora extra diurna dominical o festiva (`overtime_holiday_day`) | accrued | `accrued.HEDDFs` | BLOQUEADO | ERROR | accrued.HEDDFs: falta el desglose |
| Hora extra nocturna dominical o festiva (`overtime_holiday_night`) | accrued | `accrued.HENDFs` | BLOQUEADO | ERROR | accrued.HENDFs: falta el desglose |
| Incapacidad (`disability`) | accrued | `accrued.work_disabilities` | OK | OK |  |
| Vacaciones disfrutadas (`vacation`) | accrued | `accrued.common_vacation` | BLOQUEADO | ERROR | accrued.common_vacation: falta el desglose |
| Vacaciones compensadas (`vacation_paid`) | accrued | `accrued.paid_vacation` | OK | ERROR | accrued.paid_vacation: falta el desglose |
| Prima de servicios (`service_bonus`) | accrued | `accrued.service_bonus` | OK | ERROR | accrued.service_bonus: debe ser una lista |
| Licencia remunerada (`paid_leave`) | accrued | `accrued.paid_leave` | OK | ERROR | accrued.paid_leave: debe ser una lista |
| Licencia no remunerada (`unpaid_leave`) | accrued | `accrued.non_paid_leave` | OK | ERROR | accrued.non_paid_leave: falta el desglose |
| Licencia de maternidad o paternidad (`parental_leave`) | accrued | `accrued.maternity_leave` | OK | ERROR | accrued.maternity_leave: falta el desglose |
| Prima (`premium`) | accrued | `accrued.service_bonus` | OK | ERROR | accrued.service_bonus: falta el desglose |
| Cesantías (`severance`) | accrued | `accrued.severance` | OK | ERROR | accrued.severance: debe ser una lista |
| Intereses sobre cesantías (`severance_interest`) | accrued | `accrued.severance` | BLOQUEADO | ERROR | accrued.severance: falta el desglose |
| Indemnización (`compensation`) | accrued | `accrued.compensation` | ERROR | OK |  |
| Bonificación por retiro (`retirement_bonus`) | accrued | `accrued.withdrawal_bonus` | ERROR | ERROR | accrued.withdrawal_bonus: falta el desglose |
| Otros devengados (`other`) | accrued | Clasificar | BLOQUEADO | REVISAR | Concepto sin clasificación inequívoca en el contrato |
| Salud (`eps`) | deduction | `deductions.eps_deduction` | OK | OK |  |
| Pensión (`pension`) | deduction | `deductions.pension_deduction` | OK | OK |  |
| Fondo de Solidaridad Pensional (`solidarity`) | deduction | `deductions.fondosp_deduction_SP` | OK | OK |  |
| Fondo de Subsistencia (`subsistence`) | deduction | `deductions.fondosp_deduction_sub` | OK | OK |  |
| Retención en la fuente (`withholding`) | deduction | `deductions.withholding_at_source` | OK | OK |  |
| Libranza (`loan`) | deduction | `deductions.orders` | OK | OK |  |
| Aporte sindical (`labor_union`) | deduction | `deductions.labor_union` | OK | OK |  |
| Sanciones disciplinarias (`sanctions`) | deduction | `deductions.sanctions` | OK | OK |  |
| Embargo fiscal (`garnishment`) | deduction | `deductions.tax_liens` | OK | OK |  |
| Anticipo (`advance`) | deduction | `deductions.advances` | OK | OK |  |
| Cooperativa (`cooperative`) | deduction | `deductions.cooperative` | OK | OK |  |
| Pensión voluntaria (`voluntary`) | deduction | `deductions.voluntary_pension` | OK | OK |  |
| Otras deducciones (`other_deduction`) | deduction | `deductions.other_deductions` | OK | OK |  |
| Pagos a terceros deducidos (`third_party_payment_deduction`) | deduction | `deductions.third_party_payments` | OK | OK |  |
| Ahorro para el Fomento de la Construcción (AFC) (`afc`) | deduction | `deductions.afc` | OK | OK |  |
| Plan complementario de salud (`supplementary_plan`) | deduction | `deductions.supplementary_plan` | OK | OK |  |
| Deducción por educación (`education`) | deduction | `deductions.education` | OK | OK |  |
| Reintegro deducido (`refund_deduction`) | deduction | `deductions.refund` | OK | OK |  |
| Deuda (`debt`) | deduction | `deductions.debt` | OK | OK |  |
| orders (`orders`) | deduction | `deductions.orders` | OK | OK |  |
| other_deductions (`other_deductions`) | deduction | `deductions.other_deductions` | OK | OK |  |
| voluntary_pension (`voluntary_pension`) | deduction | `deductions.voluntary_pension` | OK | OK |  |
| withholding_at_source (`withholding_at_source`) | deduction | `deductions.withholding_at_source` | OK | OK |  |
| tax_liens (`tax_liens`) | deduction | `deductions.tax_liens` | OK | OK |  |
| paid_vacation (`paid_vacation`) | accrued | `accrued.paid_vacation` | OK | ERROR | accrued.paid_vacation: debe ser una lista |
| refund (`refund`) | accrued | `accrued.refund` | ERROR | ERROR | accrued.refund: falta el desglose |
| maternity_leave (`maternity_leave`) | accrued | `accrued.maternity_leave` | OK | ERROR | accrued.maternity_leave: debe ser una lista |
| non_paid_leave (`non_paid_leave`) | accrued | `accrued.non_paid_leave` | OK | ERROR | accrued.non_paid_leave: debe ser una lista |
| salary_assistance (`salary_assistance`) | accrued | `accrued.aid` | OK | ERROR | accrued.aid: falta el desglose; accrued.aid[].salary_assistance: falta el valor |
| non_salary_assistance (`non_salary_assistance`) | accrued | `accrued.aid` | OK | ERROR | accrued.aid: falta el desglose; accrued.aid[].non_salary_assistance: falta el valor |
| legal_strike (`legal_strike`) | accrued | `accrued.legal_strike` | OK | ERROR | accrued.legal_strike: debe ser una lista |
| other_concepts (`other_concepts`) | accrued | `accrued.other_concepts` | OK | ERROR | accrued.other_concepts: debe ser una lista |
| ordinary_compensation (`ordinary_compensation`) | accrued | `accrued.compensations` | ERROR | ERROR | accrued.compensations: falta el desglose |
| extraordinary_compensation (`extraordinary_compensation`) | accrued | `accrued.compensations` | ERROR | ERROR | accrued.compensations: falta el desglose |
| epctv_bonuses (`epctv_bonuses`) | accrued | `accrued.epctv_bonuses` | OK | ERROR | accrued.epctv_bonuses: debe ser una lista |
| advances (`advances`) | accrued | `accrued.advances` | OK | ERROR | accrued.advances: falta el desglose |
| endowment (`endowment`) | accrued | `accrued.endowment` | ERROR | OK |  |
| sustenance_support (`sustenance_support`) | accrued | `accrued.sustenance_support` | ERROR | OK |  |
| telecommuting (`telecommuting`) | accrued | `accrued.telecommuting` | ERROR | OK |  |
| withdrawal_bonus (`withdrawal_bonus`) | accrued | `accrued.withdrawal_bonus` | ERROR | OK |  |
| third_party_payments (`third_party_payments`) | accrued | `accrued.third_party_payments` | OK | ERROR | accrued.third_party_payments: falta el desglose |

## Cómo repetir la revisión

`npm run audit:payroll-mappings` lee el código actual con datos ficticios, sin iniciar servicios ni hacer envíos. Devuelve código 1 mientras haya diferencias. `--write` actualiza este informe y el JSON. Se puede indicar `--backend <ruta>` para otra ubicación del backend.

El contrato revisado se conserva en `src/utils/fixtures/nextpyme-payroll-concepts.json`. Los conceptos personalizados de una empresa requieren revisar además su configuración y snapshot.

## Propuesta pendiente de autorización

`proposals/payroll-mapping.patch` propone mapeos explícitos, una misma serialización para originales y reemplazos, validación estructural antes de guardar la transmisión y bloqueo de conceptos ambiguos. Incluye pruebas de conceptos y bonificaciones. NO está aplicado ni validado con la suite completa del backend; esa validación es obligatoria antes de integrarlo. El frontend de producción conserva el ajuste anterior de bonificaciones.

Auxilio extralegal (`allowance`), viáticos genéricos (`travel`) y otros devengados (`other`) necesitan clasificación explícita. EPCTV necesita importes separados; no se debe duplicar un mismo valor. La propuesta los bloquea hasta modelarlos.

## Comprobación del incidente real

1. Recuperar el documento y su intento de transmisión mediante `payrollService.get(id)`.
2. Revisar la línea y su `mapping` en `state.lines` con el snapshot del documento.
3. Comparar el desglose `accrued.bonuses[].non_salary_bonus` y su valor exacto en la solicitud histórica.
4. Descargar el XML del mismo documento y verificar el concepto de bonificación no salarial.
5. Si falta en la solicitud, revisar serializador y versión desplegada. Si está en la solicitud y falta en el XML, revisar el procesamiento y la respuesta de NextPyme. No reenviar documentos aceptados antes de confirmar el diagnóstico.
