# Mi plan y pagos

Configuración contiene dos entradas: **Configuración inicial**, que conserva las rutas y el asistente actual de Jarvis/Siigo, y **Mi plan y pagos**, en `/configuracion/mi-plan-y-pagos`. Los accesos desde los avisos de vencimiento y cupo abren la renovación o las recargas. La ruta y los endpoints `/billing` siguen disponibles con una suscripción vencida; las mutaciones de documentos mantienen su bloqueo.

## Alcance preparado

- Plan actual, vigencia, documentos disponibles y cupo de nómina.
- Catálogo real de planes y recargas compatibles. Siigo solo ofrece renovación cuando existe un plan activo de catálogo con precio; no se inventan precios ni paquetes.
- Selección, revisión, compra guardada por empresa y cancelación de compras pendientes. Guardar una compra no cobra, no renueva, no asigna documentos ni genera comisiones.
- Historial paginado de compras e historial de pagos que administración ya había registrado.
- Las empresas demo pueden consultar la pantalla, pero el servidor impide guardar compras.

El precio y la moneda COP se calculan en el backend. El cliente solo envía productos, referencia de reintento y la versión del plan/período que está viendo. El servidor valida esa versión, congela los productos y sus valores en la compra, evita duplicados bajo bloqueo de empresa y limita todas las consultas a la empresa autenticada. No hay un endpoint del cliente para marcar una compra como pagada. La referencia de reintento se conserva tras errores de red.

## Base de datos y endpoints

La migración `1796600000000-BillingOrders` crea únicamente `billing_orders`; no modifica ventas, documentos, cupos ni suscripciones. Está registrada en ambos DataSource. Se aplicó al entorno local durante esta implementación; debe aplicarse en los demás entornos al desplegar.

| Método | Ruta | Uso |
|---|---|---|
| GET | `/billing/overview` | Planes, cupos, catálogo, pagos anteriores y capacidad de pago en línea |
| GET | `/billing/orders?page=1&pageSize=10` | Compras de la empresa, paginadas en servidor |
| POST | `/billing/orders` | Guarda la compra con precios del servidor |
| POST | `/billing/orders/:id/cancel` | Cancela una compra pendiente |
| POST | `/billing/orders/:id/checkout` | Valida la compra y pide el checkout al adaptador de pago |

Una compra pendiente tiene una vigencia de 24 horas. Las referencias de pago usan el identificador durable de la compra. El historial muestra el vencimiento sin borrar la compra. La cancelación es idempotente y no permite cancelar pagos confirmados.

## Conectar Wompi después

Actualmente `UnconfiguredBillingCheckoutGateway.available` es `false`; el checkout responde con indisponibilidad y la interfaz muestra que los pagos en línea estarán disponibles próximamente. No se cargan scripts de terceros ni se solicitan claves. La implementación no simula pagos aprobados.

1. Sustituir el proveedor `BILLING_CHECKOUT_GATEWAY` por un adaptador Wompi. Debe crear `BillingWidgetCheckout` desde el importe y la referencia guardados, firmar la integridad en el servidor y devolver solo la llave pública y los parámetros del widget. Las claves privadas y secretos no deben llegar al frontend.
2. Implementar `BillingCheckoutLauncher` y pasarlo a `BillingPage` al declarar la ruta. Debe cargar/abrir el widget con la configuración devuelta por el backend. Cerrar el widget solo provoca una nueva consulta del historial; nunca marca el pago aprobado.
3. Implementar la recepción y verificación de eventos Wompi, con registro durable de eventos y conciliación de pagos pendientes. Comprobar firma, ambiente, comercio, referencia, importe, moneda y estado aprobado. Registrar el identificador de transacción con unicidad; repetir un evento no puede cobrar ni activar dos veces.
4. Usar los estados reservados `PAID_PENDING_APPROVAL`, `ACTIVATING`, `COMPLETED` y `FAILED` para conectar la autorización administrativa y la activación existentes. Esa conexión queda pendiente junto con Wompi: actualmente ningún endpoint mueve una compra a esos estados.
5. Separar dinero confirmado de activación. Un pago confirmado debe salir de ventas por cobrar; una compra pendiente de autorización o con una activación fallida no debe volver a cobrarse. Conservar la empresa, el asesor y los precios congelados al conectar la comisión y su mes de reconocimiento. Revalidar el plan/ciclo antes de activar; si cambió, enviarlo a revisión administrativa.
6. Probar en sandbox aprobaciones, pendientes, rechazos, cierre del navegador, eventos duplicados/desordenados y recuperación de errores de activación antes de habilitar la capacidad de checkout en producción.

La primera etapa deja listas las compras y el contrato del widget. La validación de Wompi, el registro de pagos confirmados y su conexión con la autorización/activación son parte de la siguiente etapa de integración.
