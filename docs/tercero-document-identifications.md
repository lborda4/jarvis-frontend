# Tipos de identificación de terceros

El formulario de terceros Jarvis obtiene la tabla `type_document_identifications` de NextPyme mediante `GET /integrations/jarvis/terceros/document-identifications`. La consulta se autentica con el token NextPyme de la empresa activa y utiliza el cuerpo maestro `tables: [{ table: 'type_document_identifications' }]`.

Se muestran todos los tipos recibidos con su código y nombre. NIT aparece primero y continúa como valor inicial. El valor seleccionado es el ID numérico real de NextPyme y se envía como `type_document_identification_id`. El backend valida que exista en el catálogo de la empresa y lo guarda en `jarvis_terceros.type_document_identification_id`. El código y el nombre se utilizan como información visible y para validaciones como el DV, no como identidad del envío.

Facturación, notas y documento soporte envían directamente el ID guardado del tercero. Si un registro antiguo aún no tiene ID, se resuelve una vez desde el catálogo y se guarda antes del envío. No se confunde el código DIAN con el ID de la fila ni se reemplaza un identificador inválido por NIT. Un tipo ausente o ambiguo bloquea la conversión del registro antiguo.

La edición conserva los tipos adicionales y el formulario permite reintentar una consulta de catálogo fallida. El formulario de proveedores Siigo mantiene sus opciones anteriores.

La búsqueda manual RUT desde el formulario también envía el ID seleccionado. El backend valida ese ID y lo utiliza directamente en `rut-rues`.

Requiere desplegar frontend y backend y ejecutar la migración `1799100000000-TerceroDocumentIdentificationId`. No se rellenan IDs con números fijos durante la migración: los registros antiguos se resuelven con el catálogo real al editarlos o usarlos. Las pruebas usan datos simulados y no emiten documentos reales.
