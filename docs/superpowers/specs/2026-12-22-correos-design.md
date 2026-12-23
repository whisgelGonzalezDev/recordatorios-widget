# Avisos por correo (0.4.0): diseño

## Intención

Enterarse de un vencimiento aunque no se esté frente a la PC, incluso con la PC apagada.

## Objetivos

- Un correo diario a la propia cuenta de Gmail cuando haya algo por atender.
- Sin servidor y sin contraseñas guardadas en la app.
- Activación guiada, entendible sin conocimientos técnicos.

## Fuera de alcance

- Correos a otras personas, resúmenes semanales y SMS o WhatsApp.
- Calendario del teléfono.
- Marcar como pagado desde el correo.

## Sería un fallo si

- El correo sigue reclamando algo ya pagado, borrado o desactivado y sincronizado.
- Llega más de un correo al día.
- La persona cree que está activado y no lo está.
- El programa modifica o borra algo en su Drive.

## Enfoques considerados

| Enfoque | A favor | En contra |
|---|---|---|
| **A. Copia en Drive y un programa en la cuenta de Google (elegido)** | Correo real, sin servidor, aprovecha la copia automática | Configuración manual única; refleja lo último sincronizado |
| B. Eventos en Google Calendar | Notificación en el teléfono | Exige registrar la app en Google |
| C. Servicio propio en el servidor | Control total | Mantenimiento y datos fuera de la cuenta personal |

## Cómo funciona

1. La copia automática (0.3.0) se guarda en una carpeta de Google Drive.
2. Un programa de Google Apps Script, en la cuenta de la persona, se ejecuta cada hora.
3. Pasada la hora del aviso diario, busca la copia más reciente en el Drive (por nombre `recordatorios-AAAA-MM-DD.json`, sin contar la papelera).
4. Si hay recordatorios vencidos, de hoy o dentro de su anticipación, envía un solo correo ese día.

La hora y la anticipación salen de la copia: cambiarlas en la app basta.

## El correo

- A la propia dirección.
- Asunto: `Recordatorios: N por atender`.
- Cuerpo: lista ordenada por urgencia con nombre, fecha, cuántos días faltan o pasaron y monto; al final, la fecha de la copia usada.

## En la app

Ajustes gana la sección **Correo**:

- Interruptor "Avisarme por correo". Al apagarlo, el programa deja de enviar tras la siguiente sincronización.
- Si no hay copia automática, pide elegir primero una carpeta dentro de Google Drive.
- Guía paso a paso: botón "Copiar programa", botón para abrir `script.google.com`, pegar, ejecutar `activar` y aceptar los permisos. La guía advierte que Google mostrará "app no verificada" porque el programa es personal, y cómo continuar.
- `activar` envía un correo de prueba. La app pregunta "¿Te llegó?"; solo con "Sí" el paso queda hecho. Si no, explica qué revisar.
- La app no puede comprobar por sí misma que el programa siga activo, y lo dice.

## Cambio necesario en las copias

Hoy una lista vacía no genera copia. Pasa a generarla cuando la carpeta ya fue escrita por esta instalación, para que borrar todo detenga los correos. La protección de una instalación nueva se mantiene.

## Reglas añadidas tras la revisión

- Antes de desactivar o cambiar la carpeta de copia, se deja en la anterior una copia con el correo apagado.
- Restaurar conserva el interruptor de correo de esta PC.
- El programa trata cualquier hora posterior a las 23:00 como 23:00 e ignora copias con fecha posterior a mañana.

## Errores

- Sin copia legible en el Drive: el programa avisa por correo una vez al día como máximo, y solo si el problema persiste 24 horas.
- El correo de prueba falla si no encuentra la copia, con el motivo.

## Privacidad y permisos

El programa vive en la cuenta de la persona. Google le pide permiso para leer archivos de Drive y enviar correo; el programa solo lee las copias y solo se escribe a sí mismo.

## Pruebas

La lógica del programa (qué entra en el correo y cuándo se envía) se escribe como funciones puras probadas en el repositorio. La activación real en Google la comprueba la persona.

## Novedades

Una lámina de 0.4.0 y el paso "Recibe avisos por correo".

## Aceptación

1. Con la PC apagada llega el correo del día si hay algo por atender.
2. Sin nada por atender no llega ninguno.
3. Tras marcar como pagado y sincronizar, al día siguiente ya no aparece.
4. Con el interruptor apagado no llega nada.
5. Al actualizar desde 0.3.0 no cambia ningún dato y el correo viene apagado.

## Queda a criterio de quien construya

Textos, estructura de componentes y pruebas.
