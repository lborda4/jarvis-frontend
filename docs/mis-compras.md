# Tu token — plan de Siigo

Modalidad de descarga dentro de los planes `SIIGO`, sin IA ni conexión contable con Siigo. El código estable `PURCHASE_DOWNLOADS` identifica esta modalidad; el nombre visible es **Tu token**.

- Administración → Planes y recargas → Siigo → Tu token: nombre, cupo y precio editable. El precio existente se conserva; un precio sin configurar no se interpreta como gratuito.
- Administración → Clientes → abrir cliente → Plan Siigo: asignar Tu token o volver a un plan de causación. También está en el selector Plan SIIGO de Empresas e integraciones y al crear una empresa con integración Siigo. No hay una integración ni una activación independientes.
- La empresa necesita su token NextPyme, configurable en la ficha del cliente. No necesita credenciales Siigo, certificado digital propio ni resoluciones de emisión para consultar compras.
- Con este plan Siigo se entra a `/tu-token`. `/mis-compras` redirige a esa URL. El menú y el acceso se resuelven desde el plan SIIGO; no se solicitan credenciales ni configuración contable de Siigo.
- Carga: Excel DIAN de facturas recibidas, hasta 200 registros y 5 MB, validación previa y selección de filas válidas. Trabajo durable con progreso, recuperación tras reinicios y detalle de errores.
- Cada XML debe tener el CUFE solicitado y el NIT comprador de la empresa activa. XML y datos certificados se guardan aislados por empresa.
- Excel exclusivamente detallado: una fila por ítem; importes globales expresamente identificados y repetidos, no deben sumarse por ítem.
- ZIP con XML originales y/o PDF generados desde esos XML. Máximo 200 facturas y 100 MB por descarga. Si un documento falla, se informa el error sin entregar una descarga parcial silenciosa.
- El cupo se consume al guardar una factura nueva, no al descargar o repetir un CUFE ya guardado. Cambiar el plan conserva el historial y el consumo; aún no hay cobro automático ni reinicio periódico de cupos. Los vencimientos de descarga existentes se conservan.
- Con acceso vencido o suspendido se pueden consultar y descargar documentos guardados, pero no cargar nuevos. Cambiar a causación desactiva el acceso de descarga sin borrar documentos; volver a Tu token conserva el historial y el cupo consumido.

Despliegue: actualizar frontend y backend juntos y ejecutar `SiigoTuToken1797300000000`, después de `AddPurchaseDownloads1797200000000`. No se ejecutaron migraciones contra bases de datos en esta tarea. La migración conserva el ID del plan, precio, cupo e historial. Convierte las integraciones de descarga en SIIGO; si ya existe un plan contable SIIGO activo, lo conserva y la modalidad Tu token se podrá elegir explícitamente. Desactiva los proveedores antiguos `PURCHASES`. La migración requiere otra migración explícita para deshacer la consolidación.

Se mantienen las tablas `purchase_download_accounts`, `purchase_download_documents`, `purchase_download_jobs` y las rutas de operación `/purchases`. Se retira la asignación administrativa independiente `/admin/purchases`; ahora se usa la suscripción SIIGO. La cola usa leases en PostgreSQL, sin transacciones abiertas durante llamadas a NextPyme. No usa los workers de compras Siigo ni sus recuperaciones de IA.
