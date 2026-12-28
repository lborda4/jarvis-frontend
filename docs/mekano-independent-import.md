# Importación independiente de Plantilla Mekano

La empresa necesita únicamente su plan Mekano activo y la conexión de NextPyme configurada por administración. No necesita contratar Tu token. El cliente sube el Excel descargado del token DIAN; no se pega una credencial DIAN en un campo de texto.

El archivo se envía a `POST /mekano/import` (máximo 5 MB y 10.000 CUFEs distintos). Se reutiliza el lector de Excel para extraer CUFE/CUDE, omitir celdas inválidas y duplicados. La consulta empieza automáticamente sin modal de selección. El transporte consulta `return-invoice-data` por CUFE usando el token NextPyme de la empresa, valida el CUFE y que el comprador o emisor corresponda a su NIT.

Los documentos se guardan en `mekano_documents`; las cargas y su avance en `mekano_import_jobs`. No se consulta el plan ni se consume el cupo de Tu token. Se comparte exclusivamente el control técnico de frecuencia del proveedor para no exceder sus límites entre productos.

La cola persiste avances por CUFE, recupera trabajos interrumpidos, limita reintentos y permite reintentar errores desde la pantalla. Volver a cargar un CUFE ya importado reutiliza el documento de Mekano sin consultar otra vez al proveedor.

La tabla principal muestra las columnas solicitadas con los mismos valores agrupados por referencia/impuesto que el Excel de Mekano. Los números internos se reservan únicamente al exportar. La clasificación y los parámetros siguen disponibles para resolver pendientes antes de descargar.

## Despliegue

Desplegar frontend y backend y ejecutar la migración `1799000000000-MekanoIndependentImport`. Conserva mediante una copia los documentos que Mekano mostraba antes y cambia sus claves foráneas al almacenamiento propio. No borra los originales de Tu token. La separación no tiene reversión automática destructiva: una reversión requiere una migración explícita de datos.

Las pruebas utilizan proveedor y base de datos simulados; no se hicieron consultas ni importaciones reales en producción.
