# Mi día (0.6.0)

## Intención
Empezar la jornada con un plan de tareas, medir cuánto toma cada una sin depender de la memoria y
cerrar el día viendo cómo salió. La app sigue siendo simple para alguien sin manejo de tecnología.

## Alcance
- Pestañas "Mi día" y "Pagos".
- Ajustes: abrir al empezar la jornada (sí), inicio (08:00), fin (17:00), días laborables (lunes a
  viernes), minutos sin uso para preguntar (10).
- La ventana se abre sola una vez por día laborable, la primera vez que la PC está encendida entre el
  inicio y el fin.
- Tarea: nombre y estimación (15 min, 30 min, 1 h, 2 h). Una sola activa a la vez.
- Aviso cuando faltan 15 min (a la mitad si la estimación es de 30 min o menos) y al cumplirse el
  tiempo; en el segundo la ventana se abre. En la app: Ya terminé, Sigo, Pausar, +15, +30.
- Ausencia: si la PC queda sin uso, se suspende o se apaga con una tarea activa, al volver se
  pregunta si ese tiempo cuenta.
- Tarea "no planificada": la agregada después de haber iniciado alguna ese día.
- Al llegar el fin: resumen con tareas terminadas, tiempo trabajado contra planificado y estimado
  contra real por tarea. Lo pendiente se pasa al siguiente día laborable o se descarta.

Fuera: tareas que se repiten, historial semanal, nota única de rendimiento, tareas por correo.

## Enfoques
- Cronómetro manual: simple, mide de más si se olvida pausar.
- Manual con protección (elegido): pregunta al volver y avisa antes de cumplirse el tiempo.
- Seguimiento automático de programas: invasivo y no sabe a qué tarea corresponde.

## Datos
`tasks` en el archivo de datos, sin subir la versión (el programa de correo ya instalado no la mira y
una app anterior conserva el campo). Las copias de seguridad incluyen las tareas; los campos que
cambian solos mientras corre el cronómetro no generan copias nuevas.
