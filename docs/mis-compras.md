# Mis compras

Producto independiente (`PURCHASES`), sin IA ni conexión contable con Siigo.

- Administración → Planes → Mis compras: nombre, cupo y precio editable. El plan inicial no tiene precio configurado; no se interpreta como gratuito.
- Administración → Clientes → abrir cliente → Mis compras: asignar plan, habilitar/deshabilitar y fijar vencimiento opcional. También está disponible al crear una empresa desde admin.
- La empresa necesita su token NextPyme, configurable en la ficha del cliente. No necesita credenciales Siigo, certificado digital propio ni resoluciones de emisión para consultar compras.
- Clientes con solo este producto entran a `/mis-compras`. Si tienen otros productos activos, Mis compras aparece además en el sidebar.
- Carga: Excel DIAN de facturas recibidas, hasta 200 registros y 5 MB, validación previa y selección de filas válidas. Trabajo durable con progreso, recuperación tras reinicios y detalle de errores.
- Cada XML debe tener el CUFE solicitado y el NIT comprador de la empresa activa. XML y datos certificados se guardan aislados por empresa.
- Excel exclusivamente detallado: una fila por ítem; importes globales expresamente identificados y repetidos, no deben sumarse por ítem.
- ZIP con XML originales y/o PDF generados desde esos XML. Máximo 200 facturas y 100 MB por descarga. Si un documento falla, se informa el error sin entregar una descarga parcial silenciosa.
- El cupo se consume al guardar una factura nueva, no al descargar o repetir un CUFE ya guardado. Cambiar el plan o su vencimiento conserva el historial y el consumo; aún no hay cobro automático ni reinicio periódico de cupos.
- Con acceso vencido se pueden consultar y descargar documentos guardados, pero no cargar nuevos. Deshabilitar el producto revoca el acceso.

Backend: ejecutar la migración `AddPurchaseDownloads1797200000000` y reiniciar. Tablas `purchase_download_accounts`, `purchase_download_documents`, `purchase_download_jobs`. La cola usa leases en PostgreSQL, sin transacciones abiertas durante llamadas a NextPyme. No usa los workers de compras Siigo ni sus recuperaciones de IA.
