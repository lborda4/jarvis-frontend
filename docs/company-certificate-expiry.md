# Actualizar el vencimiento de una empresa

En Administración → Clientes → Editar empresa → NextPyme, usar **Actualizar fecha de
vencimiento**. El botón consulta el certificado con el NIT y las credenciales
guardadas, y guarda su vigencia antes de mostrar la confirmación. No requiere
volver a guardar el ID de software ni reasignar el plan. Se permite consultar otra
vez aunque ya haya una fecha guardada.

Al guardar por primera vez o actualizar el token propio de un cliente Jarvis o
Siigo, también se consulta el certificado con el token de Jarvis y el NIT del
cliente, aunque todavía no tenga ID de software. Credenciales y vigencia se
guardan juntas y la respuesta actualiza la fecha en pantalla. Esto también aplica
al guardado desde la cartera del asesor.

La consulta usa siempre `companies.next_pyme_token` de JARVIS COLOMBIA S.A.S.,
identificada por el NIT `902086460`. El NIT de la URL corresponde a la empresa
seleccionada, leída por el ID recibido en la ruta. No requiere un token propio
del cliente ni utiliza `integrations.credentials` como respaldo. Si falta el
token de Jarvis se informa el problema. El token del cURL de ejemplo no forma
parte del código. Las consultas de resoluciones y nómina conservan el token
propio de cada empresa.

La llamada externa es `GET /certificates-listing/{nit}` con la cabecera
`Authorization: Bearer <token guardado de Jarvis>`. Se eliminan puntos, espacios y el
dígito de verificación del formato del NIT para construir la ruta. El ID de software
no se utiliza en esta petición. El navegador envía solo el ID de empresa, no la
máscara del token que se muestra en pantalla.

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
- No se pudo consultar el certificado: el mensaje distingue rechazo de autorización
  (401/403), ruta no encontrada (404), otros errores HTTP, falta de conexión, NIT
  inválido y una respuesta que no contiene la fecha en el formato esperado. Un error
  genérico no demuestra que el token guardado sea incorrecto. Los logs seguros del
  cliente NextPyme indican NIT, estado HTTP y etapa del fallo; para respuestas sin
  fecha válida incluyen la estructura y campos de fecha permitidos. No registran
  tokens, respuestas completas ni P12.
- HTTP 200 con `success: false`: el servicio rechazó la consulta y no entregó datos
  utilizables del certificado. Se distingue de un fallo de formato de fecha. El
  diagnóstico clasifica frases conocidas del mensaje como autorización, certificado
  no encontrado, empresa no encontrada o límite de consultas; cualquier texto no
  reconocido se deja como rechazo sin clasificar. El texto arbitrario del servicio
  no se muestra ni se registra. El filtro HTTP conserva únicamente estos motivos
  permitidos y el estado HTTP para esta operación de administración.
- No se pudo confirmar el guardado: revisar conexión a la base de datos, migraciones
  y logs del backend antes de repetir. No se muestra una fecha nueva como confirmada
  si falla el guardado.
- Configuración modificada durante la consulta: recargar la ficha e intentar de
  nuevo. La respuesta anterior no reemplaza una configuración más reciente.

Las empresas demo no consultan certificados reales. Las empresas sin integración
activa Jarvis/Siigo muestran el botón deshabilitado con una explicación.

Las pruebas usan respuestas simuladas. No se ejecutaron migraciones ni consultas
reales de certificados de clientes al implementar este cambio.
