# Eliminar una empresa

En Administración → Clientes → Editar cliente aparece **Eliminar empresa** solo
para administradores. El modal exige escribir el NIT exacto y confirmar con
**Eliminar definitivamente**. El cierre queda bloqueado durante la operación.

`DELETE /admin/companies/:companyId` recibe `{ confirmationNit }`. El `AdminGuard`
verifica el rol actual en la base de datos, además de la autenticación habitual.
El UUID se valida en el controlador y el NIT se compara bajo bloqueo de empresa.
La empresa principal Jarvis (NIT 902086460) está protegida porque su credencial
es compartida por las consultas de certificados.

El backend elimina en una sola transacción las filas del tenant con `company_id`
y sus descendientes por claves foráneas, incluidos detalles sin `company_id`.
Consulta los catálogos de PostgreSQL para respetar el orden de dependencias del
esquema instalado; no desactiva restricciones ni modifica el esquema. Ante una
dependencia circular o un fallo de restricción, revierte toda la operación.
Las operaciones activas registradas en el bloqueo de facturación impiden borrar.

Se eliminan los accesos vinculados, pero se conservan las cuentas de usuario,
asesores y catálogos compartidos, así como los datos de otras empresas. No se
llama a proveedores ni se anulan documentos emitidos en DIAN, Siigo o NextPyme.

Después de eliminar se invalidan las cachés de la ficha, el directorio y los
datos del tenant. Si el administrador tenía seleccionada esa empresa, se cierra
su sesión; en otro caso se actualizan sus empresas y se vuelve al directorio.

Se deben desplegar backend y frontend. No requiere una migración. Las pruebas
usan repositorios simulados; no eliminan empresas de una base de datos real.
