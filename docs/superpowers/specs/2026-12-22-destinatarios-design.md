# Avisos a otras personas (0.5.0)

## Para qué
Que quien usa o paga algo reciba un correo cuando está por vencer, sin ver el resto de la lista.

## Enfoques
- **A. Marcar personas en cada recordatorio (elegido).** Cada quien recibe solo lo suyo.
- B. Todas las personas reciben todo. Más simple, pero expone todos los pagos.

## En la app
- Ajustes, Correo: lista de personas (nombre y correo): agregar, editar, quitar. El correo se valida y no se repite. Quitar a una persona la desmarca de todos los recordatorios.
- Formulario de recordatorio: "Avisar también a", una casilla por persona. Sin personas agregadas no aparece.
- Sin marcas, solo se avisa al dueño.
- "Avisarme por correo" apagado detiene todos los correos, también los de otras personas.

## Correos a otras personas
- Salen del Gmail del dueño, a la misma hora diaria.
- Un aviso cuando el recordatorio entra en su plazo (o al marcar a la persona, si ya estaba dentro) y otro el día del vencimiento. Si ambos caen el mismo día, uno solo.
- Vencidos: no se les insiste. Pagados: no se envían.
- Un correo por persona y por día, agrupando sus recordatorios. Excepción: algo que vence hoy y se marcó después del envío sale igual.
- Contenido: saludo, nombre, fecha y monto de lo suyo. Sin notas ni datos de otros.
- El correo del dueño no cambia.

## Datos y programa
- Las personas y las marcas van en los datos de la app y en la copia de Drive.
- Restaurar una copia sin personas conserva las actuales.
- El programa recuerda qué envió por persona, recordatorio y fecha; una fecha nueva vuelve a avisar. Lo recuerda hasta que pasa esa fecha, aunque se desmarque, para no repetir.
- Corregir el correo de una persona le vuelve a enviar lo pendiente. Un envío del día que falla se reintenta cada hora.
- Una dirección que falla no detiene las demás y se le informa al dueño.
- Actualización: pegar el programa nuevo en el mismo proyecto y ejecutar `activar`. El correo de prueba (solo al dueño) dice a cuántas personas puede avisar; así se confirma que quedó actualizado. La app lo pide con un paso nuevo del recorrido.

## Fuera de alcance
- Que la otra persona marque algo como pagado o responda a la app.
- Columna de personas al importar desde Excel.
- Dividir montos entre varias personas.
