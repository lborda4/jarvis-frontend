# Captura de horarios de horas extra

El formulario usa un único calendario de rango para las fechas y separa Inicio
y Fin en tarjetas con hora en formato de 24 horas y minutos. La lectura inferior
muestra el equivalente en a. m./p. m.
No se pide capturar segundos: cada horario nuevo o modificado se compone como
`YYYY-MM-DDTHH:MM:00`, sin convertir zonas horarias. Los horarios anteriores no
se reescriben al abrirlos; si contienen segundos distintos de cero, el formulario
informa que se conserva su precisión hasta que el usuario cambie ese horario.

Se conservan la cantidad de horas, los valores y las validaciones de período e
inicio anterior al fin. No se redondean automáticamente cantidades ni pagos.
Una selección incompleta no pasa las validaciones de nómina ni puede transmitirse.

## Criterio normativo revisado

El [anexo técnico DIAN, Resolución 000013 de 2021](https://www.dian.gov.co/normatividad/Normatividad/Resoluci%C3%B3n%20000013%20de%2011-02-2021.pdf)
establece `YYYY-MM-DDTHH:MM:SS` para HoraInicio/HoraFin (NIE074/NIE075).
Se conserva ese formato, completando `SS` con `00` para la captura por minuto.

El [artículo 12 de la Ley 2466 de 2025](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=260676)
modifica el registro del trabajo suplementario del artículo 162 del CST. Exige
registrar horas laboradas y distinguir las diurnas y nocturnas; el texto revisado
no exige un control de captura manual de segundos. Esto sustenta simplificar la
interfaz, sin interpretarlo como autorización para reducir tiempo efectivamente
trabajado o borrar precisión de registros anteriores.
