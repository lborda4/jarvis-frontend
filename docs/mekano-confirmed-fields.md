# Campos confirmados de Plantilla Mekano

- FECHA: fecha de emisión de la factura original.
- FECHA VENCIMIENTO: fecha de emisión más 30 días calendario, tanto de contado como a crédito. Se ignora el vencimiento informado en la factura para esta plantilla.
- TERCERO: NIT del tercero sin dígito de verificación. Se eliminan separadores y el dígito indicado tras el guion; no se recorta el último dígito de un NIT que ya venga sin DV.
- % CONDICIONADO y VALOR CONDICIONADO: 0.
- VENDEDOR: NA.
- CENTRO: C1.
- CANTIDAD ENTRADA: 1; CANTIDAD SALIDA: 0; BRUTO: 0.
- NOTA: prefijo y consecutivo originales de la factura, conservando sus ceros iniciales.
- USUARIO: SUPERVISOR.
- No se generan columnas SQL, ni visibles ni ocultas, en el archivo Excel.

La vista principal y el Excel aplican las mismas reglas. Los valores fijos prevalecen sobre parámetros históricos. El cálculo de fechas utiliza UTC para sumar días calendario sin cambios por zona horaria y contempla fin de mes, año y años bisiestos.

La agrupación de compra/gasto y las referencias por IVA siguen pendientes de reglas definitivas; este cambio no redefine esa agrupación. No requiere una migración adicional de base de datos.
