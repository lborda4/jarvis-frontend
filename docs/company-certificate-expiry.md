# Actualizar el vencimiento de una empresa

En Administración → Clientes → Editar empresa → NextPyme, usar **Actualizar fecha de
vencimiento**. El botón consulta el certificado con el NIT y las credenciales
guardadas, y guarda su vigencia antes de mostrar la confirmación. No requiere
volver a guardar el ID de software ni reasignar el plan. Se permite consultar otra
vez aunque ya haya una fecha guardada.

El token propio de la empresa tiene prioridad. Cuando falta, se usa el token global
configurado en la empresa de catálogo con NIT `902086460`, siguiendo la configuración
existente del backend. Ese NIT identifica la configuración global; la consulta del
certificado siempre usa el NIT de la empresa seleccionada. No se usa el token de
ejemplo de un cURL.

La fecha se almacena en `integrations.jarvis_certificate_term` para las integraciones
activas Jarvis/Siigo. El listado, la ficha y las consultas de vigencia reutilizan ese
valor. Se actualiza solo el certificado: el plan, las credenciales, el inicio de la
suscripción y el ciclo de documentos no se reasignan. Una fecha recuperada puede
corregir la clasificación de la suscripción como vigente o vencida.

## Publicación

1. Publicar los cambios de **jarvis-backend** y **jarvis-frontend**. Un PR abierto o
   desplegar únicamente el frontend no incorpora la nueva ruta del servidor.
2. Confirmar que `VITE_API_BASE_URL` del frontend publicado apunta a ese backend.
3. El backend debe tener aplicada la migración
   `AddJarvisCertificateTerm1795500000000`, que agrega la columna JSONB indicada.
   No se requiere una migración nueva para el botón. La configuración del backend
   usa `DB_MIGRATIONS_RUN` para ejecutar migraciones al iniciar; revisar su valor y
   los logs del despliegue. El script local `migration:run` fuerza `NODE_ENV=local`:
   no usarlo suponiendo que apunta a producción.
4. Recargar el frontend, abrir la empresa y pulsar el botón en NextPyme. Al confirmar,
   la fecha aparece en la ficha y se invalidan las lecturas anteriores del listado.

## Si no se puede actualizar

- Función no disponible o ruta inexistente: revisar el despliegue del backend y la
  URL de API del frontend. La ruta es
  `POST /admin/companies/:companyId/nextpyme/certificate/refresh`, protegida por el
  guard de administración. No recibe un NIT ni un token desde el navegador.
- No se pudo consultar el certificado: revisar el token guardado y que el NIT tenga
  un certificado digital con fecha válida. Los logs seguros del cliente NextPyme
  indican el NIT, el estado HTTP y la etapa que falló; no registran tokens ni P12.
- No se pudo confirmar el guardado: revisar conexión a la base de datos, migraciones
  y logs del backend antes de repetir. No se muestra una fecha nueva como confirmada
  si falla el guardado.
- Configuración modificada durante la consulta: recargar la ficha e intentar de
  nuevo. La respuesta anterior no reemplaza una configuración más reciente.

Las empresas demo no consultan certificados reales. Las empresas sin integración
activa Jarvis/Siigo muestran el botón deshabilitado con una explicación.

Las pruebas usan respuestas simuladas. No se ejecutaron migraciones ni consultas
reales de certificados de clientes al implementar este cambio.
