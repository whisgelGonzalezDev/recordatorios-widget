# Recordatorios: diseño del MVP

## Intención

Un pago anotado en un Excel venció porque el Excel no avisa. La app debe avisar sola de pagos, suscripciones y otras cosas que vencen, y permitir cargarlas en masa.

## Objetivos

- Avisar antes del vencimiento e insistir hasta que se marque como pagado.
- Guardar un registro genérico que sirva para pagos, suscripciones y otros.
- Cargar muchos registros de una vez desde una plantilla.
- Funcionar en Windows 10 y Windows 11.
- Empezar pequeño y crecer por funciones.

## Fuera del MVP

- Avisos al teléfono, sincronización, cuentas de usuario o servidor.
- Campos definidos por el usuario.
- Importar archivos con un formato distinto al de la plantilla.
- Conexión con bancos o realizar pagos.
- Panel de Widgets de Windows 11.

## Qué sería un fracaso

- Un vencimiento que pasa sin aviso con la PC encendida.
- Una importación que descarta o altera filas sin decirlo.
- Una app tan pesada que den ganas de cerrarla.

## Restricciones

- Windows no muestra avisos de una app apagada: la app debe estar abierta en la bandeja. Con la PC apagada no hay aviso; se muestra al volver a encender.
- Tauri usa WebView2; el instalador debe descargarlo si el equipo no lo tiene.
- El equipo de desarrollo tiene Windows 11. Windows 10 se prueba en otra PC o en una máquina virtual.
- Falta instalar Rust y las herramientas de compilación de C++.

## Enfoques considerados

| Enfoque | A favor | En contra |
|---|---|---|
| Tauri (elegido) | Liviana, interfaz en React y TypeScript | Requiere Rust; depende de WebView2 |
| Electron | Solo TypeScript, sin instalar herramientas nuevas | Instalador grande y mucho consumo de memoria |
| C# con WPF | Nativa, buena integración con Windows | No reutiliza React; requiere un SDK de .NET vigente |

Elegido Tauri por ser una app abierta todo el día y por usar React y TypeScript.

## Datos

| Campo | Obligatorio | Valores |
|---|---|---|
| Nombre | Sí | Texto |
| Categoría | Sí | Pago, Suscripción, Otro, o una nueva |
| Próxima fecha | Sí | Fecha sin hora |
| Se repite | Sí | No, Semanal, Mensual, Anual |
| Monto | No | Número |
| Moneda | No | Código, por ejemplo USD; hay una por defecto |
| Avisar antes | No | Días; por defecto 3 |
| Notas | No | Texto libre |

Los datos se guardan solo en la PC.

## Comportamiento

### Ventana y bandeja

- Icono junto al reloj. Al pulsarlo abre una ventana pequeña con la lista ordenada por fecha, con los vencidos primero.
- Cada fila: nombre, categoría, cuándo vence, monto si tiene, y el botón "Pagado".
- Desde la ventana se puede agregar, editar, eliminar (con confirmación) e importar.
- Cerrar la ventana la oculta. "Salir" está en el menú del icono.
- Arranca con Windows; se puede desactivar.
- Solo puede haber una instancia abierta.
- Interfaz en español.

### Avisos

- Un registro entra en aviso desde `fecha - días de anticipación` y sigue hasta marcarse como pagado, incluso vencido.
- Como máximo una notificación por día, a partir de las 9:00, que resume todo lo que está en aviso.
- Se revisa al abrir la app, al reanudar el equipo y periódicamente. Si a las 9:00 estaba apagado, avisa al encender.
- Un registro creado o importado que ya está en aviso se notifica de inmediato, sin contar para el límite diario. Una importación genera un solo resumen.
- El icono de la bandeja cambia mientras haya algo vencido o que vence hoy, por si las notificaciones están silenciadas.

### Marcar como pagado

- Sin repetición: pasa a completados.
- Con repetición: la fecha avanza un periodo desde la fecha que tenía, no desde hoy. Si sigue en el pasado, sigue vencido.
- Mensual y anual conservan el día original: el 31 cae en el último día de los meses cortos y vuelve al 31.
- Se puede deshacer la última marca.

### Importación

- Un botón entrega la plantilla en `.xlsx` con las columnas de la tabla de datos y una fila de ejemplo.
- Se importa `.xlsx` o `.csv` (separado por coma o punto y coma).
- Fechas: celda de fecha de Excel o texto `DD/MM/AAAA`.
- Antes de guardar hay una vista previa: filas válidas, filas con error (número de fila y motivo) y posibles duplicados (mismo nombre, categoría y fecha).
- Se guardan las filas válidas. Los duplicados se omiten salvo que se marquen. La importación nunca modifica registros existentes.
- Una categoría nueva en el archivo se crea al importar.

## Criterios de aceptación

1. En Windows 10 y 11 se instala, arranca con Windows y queda en la bandeja.
2. Un registro a 3 días o menos genera una notificación sin abrir la ventana.
3. Marcar un pago mensual del 31/01 lo mueve al último día de febrero y luego al 31/03.
4. Una plantilla con filas válidas e inválidas importa las válidas y explica cada inválida.
5. Los datos siguen ahí después de reiniciar.

## Después del MVP

Sin orden acordado: exportar y respaldar, totales por mes y categoría, historial de pagos, ventana anclada al escritorio, avisos al teléfono, campos propios.

## Queda a criterio de quien construye

Formato de almacenamiento local, librería para leer Excel, apariencia, estructura del código y pruebas. Abrir la ventana al pulsar la notificación se incluye solo si Tauri lo permite en Windows sin trabajo desproporcionado.
