# Jornadas de horas extra y recargos

El anexo técnico DIAN de nómina electrónica permite de cero a múltiples registros (`0-N`) por tipo de hora extra o recargo. Cada registro tiene su propio inicio, fin, cantidad, porcentaje y pago.

Fuente primaria: [Resolución DIAN 000013 de 2021 y anexo técnico](https://www.dian.gov.co/normatividad/Normatividad/Resoluci%C3%B3n%20000013%20de%2011-02-2021.pdf), tablas HED/HEN y recargos dominicales/festivos.

En Jarvis se agrega una fila por jornada. Se pueden repetir el mismo tipo y combinar tipos diferentes dentro del mismo período. Una selección múltiple sobre una misma cantidad y pago duplicaría importes; por eso cada jornada selecciona un solo recargo y se agrega de forma independiente.

El selector de recargo sincroniza el concepto del ingreso. Los siete tipos se envían como listas separadas: `HEDs`, `HENs`, `HRNs`, `HEDDFs`, `HRDDFs`, `HENDFs` y `HRNDFs`. El ID se obtiene del catálogo de NextPyme, sin fijarlo ni confundirlo con el porcentaje legal. Los recargos desconocidos no se homologan por coincidencias parciales de nombre.

Agregar crea un ID de jornada nuevo; editar conserva ese ID y cambia solo esa fila. Después de agregar se vacían cantidad, valor y horarios, conservando el concepto para ingresar otra jornada. Los conceptos únicos como salario y aportes mantienen su comportamiento.

Los registros antiguos de recargos sin fechas, horas o ID maestro deben completarse antes de enviar. No se inventan horarios ni se convierten importes en cantidades. Los cambios requieren desplegar frontend y backend juntos; no requieren migración de base de datos.

La cardinalidad técnica permite varios registros; no autoriza jornadas que excedan límites laborales ni sustituye la clasificación y liquidación de los recargos aplicables.
