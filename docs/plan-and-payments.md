# Mi plan y pagos: transferencias bancarias

Configuración conserva «Configuración inicial» y «Mi plan y pagos» (/configuracion/mi-plan-y-pagos). El cliente puede consultar su plan, preparar recargas o renovaciones y reportar una transferencia. La pantalla sigue disponible con el plan vencido, sin habilitar la emisión de documentos.

El vencimiento de la empresa y sus suscripciones corresponde al certificado digital consultado en NextPyme mediante `GET /api/ubl2.1/certificates-listing/{nit_empresa}` con el token guardado de JARVIS COLOMBIA (NIT 902086460), incluso si la empresa destino tiene su propio token. Se guarda en `jarvis_certificate_term` y se reutiliza cuando ya está disponible. Sin certificado, el vencimiento es `null`: la creación de la empresa, la periodicidad del plan y el registro de una renovación no generan una fecha estimada. Administración, comerciales y las validaciones de acceso usan esta misma regla.

## Flujo

1. El cliente selecciona productos del catálogo real. El servidor calcula el total COP, congela productos y precios y guarda la compra por empresa. Prepararla no cobra ni activa saldo.
2. Se muestra el QR original de Bancolombia, destinatario Jarvis Colombia SAS, llave 0093651379 y total. El QR es estático: el cliente introduce en el banco el valor exacto mostrado. El cartel procede del PDF suministrado por Jarvis; no se reconstruyó el código QR.
3. El cliente adjunta un comprobante PDF, JPG o PNG de hasta 10 MB e indica la fecha; puede añadir una nota. El servidor valida el contenido y lo guarda con el reporte en `payment_report`, sin modificar el esquema. Los listados devuelven solo los datos del archivo. Su descarga requiere autenticación y pertenencia a la empresa o permisos de administración. Los reportes anteriores con referencia siguen disponibles. El estado PAYMENT_REPORTED no implica dinero recibido ni genera créditos.
4. En Administración → Transferencias, el administrador descarga el comprobante y compara el reporte con el ingreso real en el banco. Introduce la referencia bancaria verificada y el importe recibido, que debe coincidir con el total. Un movimiento bancario no puede financiar dos compras.
5. «Confirmar y activar» registra quién verificó el ingreso y cuándo, y reutiliza la activación de recargas y renovaciones. Identificadores estables impiden duplicar saldos al reintentar. Las comisiones conservan el mes en que se confirmó el ingreso.
6. Si NextPyme no confirma una asignación, el dinero permanece confirmado y la activación queda por revisar. Consultar la misma operación no envía otro paquete. Administración debe conciliar el saldo del proveedor antes de cualquier asignación manual. Una renovación ya aplicada no vuelve a extender el período al reintentar.

«Devolver reporte» se permite antes de confirmar dinero recibido y requiere un motivo visible para el cliente. No equivale a reembolsar. El cliente no puede cancelar una compra reportada o confirmada. No hay devoluciones bancarias automáticas.

Las instrucciones para iniciar una transferencia duran 24 horas. Si el cliente ya pagó y el plazo venció, puede reportarlo para revisión; no se le muestra un QR para iniciar otro pago de esa compra. Al activar se revalidan plan, período y catálogo: cualquier discrepancia conserva el ingreso confirmado y exige revisión sin aplicar otro producto.

La ficha administrativa del cliente enlaza a sus transferencias filtradas. «Actualizar» en Mi plan y pagos consulta el estado y saldo actuales. El QR no notifica ingresos a Jarvis: la confirmación bancaria es manual.

## API

| Método | Ruta | Uso |
|---|---|---|
| GET | /billing/overview | Plan, cupos, catálogo y datos bancarios de recepción |
| GET | /billing/orders?page=1&pageSize=10 | Historial de la empresa autenticada |
| POST | /billing/orders | Preparar compra con precios del servidor |
| POST | /billing/orders/:id/cancel | Cancelar compra aún no reportada |
| GET | /billing/orders/:id/payment-instructions | Validar empresa, vigencia y plan antes de mostrar cómo transferir |
| POST | /billing/orders/:id/report-payment | Enviar multipart con file, paidOn y notes; no confirma ingreso |
| GET | /billing/orders/:id/receipt | Descargar el comprobante de la empresa autenticada |
| GET | /admin/billing/orders?page=1&companyId=... | Cola administrativa paginada; filtro por cliente opcional |
| GET | /admin/billing/orders/:id/receipt | Descargar el comprobante para revisión administrativa |
| POST | /admin/billing/orders/:id/confirm | Verificar referencia e importe exacto, y activar |
| POST | /admin/billing/orders/:id/reject | Devolver reporte no confirmado con un motivo |
| POST | /admin/billing/orders/:id/activate | Consultar o retomar la activación de un ingreso verificado |

Las rutas administrativas aplican AdminGuard. El servidor identifica al verificador desde su sesión; el cliente no puede enviar paidAt, verificador, otra empresa, precio o saldo a acreditar. Los modales se bloquean durante operaciones y no se cierran con Escape ni con clic fuera.

## Esquema y despliegue

- 1796600000000-BillingOrders crea las compras por empresa con precios congelados y referencia idempotente.
- 1796686400000-BillingBankTransfers añade el reporte, su fecha, el administrador verificador, la marca de aplicación de renovación y el motivo de revisión; permite PAYMENT_REPORTED. Se aplicó en el entorno configurado como local. Ejecutar migraciones en otros entornos antes de desplegar el backend.
- public/payments/bancolombia-qr.pdf conserva el documento recibido. El PNG se extrajo sin regenerar el QR. El componente muestra una ventana CSS del cartel y permite abrir el original. Si se cambia el cartel, revisar visualmente la ventana, la llave y el destinatario antes de publicarlo.
- Los datos de recepción se definen en backend/src/billing/bank-transfer.config.ts. La llave es texto para conservar los ceros iniciales.

Wompi no está conectado ni se carga un widget. El contrato de checkout del backend sigue deshabilitado como reserva técnica y no participa en este flujo. Una futura confirmación automática necesitará una integración bancaria o de pagos con validación y conciliación de ingresos en el servidor.
