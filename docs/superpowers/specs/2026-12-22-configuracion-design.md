# Configuración (0.3.0): diseño

## Intención

Que cada persona ajuste los avisos y la apariencia a su gusto, y que no pierda sus datos si la PC falla. Los textos deben entenderse sin conocimientos técnicos.

## Objetivos

- Elegir la hora del aviso diario y la anticipación por defecto.
- Elegir tema: como Windows, claro u oscuro.
- Guardar y restaurar una copia de los datos, a mano y automáticamente.
- Ajustes ordenados por secciones.

## Fuera de alcance

- Envío de correos (tanda 4).
- Sincronizar o mezclar datos entre varias PC.
- Cuentas o conexión directa con servicios en la nube.
- Varios avisos al día, silenciar días o sonidos.

## Sería un fallo si

- Restaurar borra datos sin poder recuperarlos.
- La copia automática deja de funcionar sin que la persona se entere.
- La app borra en la carpeta elegida archivos que no creó.
- Actualizar desde 0.2.1 cambia algún dato o el comportamiento de los avisos.

## Enfoques considerados

| Enfoque | A favor | En contra |
|---|---|---|
| A. Copia solo manual | Lo más simple | Protege solo si la persona se acuerda |
| **B. Manual y automática en una carpeta (elegido)** | Protege sin pensar; con una carpeta de OneDrive o Drive queda fuera de la PC | Más estados que atender (carpeta ausente, fallos) |

Una copia en la nube propia exigiría cuentas y contraseñas; no encaja.

## Pantalla de Ajustes

```
Avisos
  Hora del aviso diario          [ 09:00 ]
  Avisar antes (por defecto)     [ 3 días ]
  [ Probar aviso ]
Apariencia
  Tema     Como Windows | Claro | Oscuro
Tus datos
  Copia automática: carpeta, fecha de la última, [ Elegir carpeta ] [ Desactivar ]
  [ Guardar copia ]  [ Restaurar copia ]
General
  Moneda, iniciar con Windows, ver el recorrido
```

Los cambios se guardan al momento, sin botón "Guardar" (la moneda, al salir del campo).

## Reglas

**Avisos**
- Hora por defecto 09:00; anticipación por defecto 3 (de 0 a 365).
- Si la PC estaba apagada a esa hora, el aviso sale al abrir la app ese día.
- Si el aviso de hoy ya salió, cambiar la hora no lo repite.
- La anticipación por defecto solo afecta a lo nuevo: formulario y filas importadas sin ese dato.

**Copia**
- Un archivo con todos los datos, `recordatorios-AAAA-MM-DD.json`.
- La copia manual se sugiere como `mi-copia-recordatorios-AAAA-MM-DD.json`, fuera de la rotación.
- Una lista vacía no genera copia automática. Si la carpeta elegida ya tiene copias, se ofrece restaurar la más reciente, y la primera escritura nunca reemplaza un archivo ajeno (se renombra a `anterior-...`).
- Automática: apagada hasta elegir carpeta. Al elegirla se guarda una copia enseguida. Después, se actualiza la del día cuando hay cambios. Se conservan las 10 fechas más recientes; solo se borran archivos con ese patrón de nombre.
- Si falla (carpeta movida, disco lleno), la app sigue guardando sus datos normales y muestra un aviso con la forma de elegir otra carpeta.

**Restaurar**
- Valida el archivo antes de tocar nada; si no sirve, lo explica.
- Muestra la fecha del archivo y cuántos recordatorios trae, frente a cuántos hay ahora, y pide confirmación.
- Guarda lo actual en `data.antes-de-restaurar.json` antes de reemplazar.
- Reemplaza recordatorios, categorías, moneda, hora, anticipación y tema. Conserva lo propio de esta PC: inicio con Windows, carpeta de copia y recorrido visto.

## Datos

Se mantiene `version: 2`; los ajustes nuevos se completan con sus valores por defecto al leer, así que volver a 0.2.1 sigue siendo posible.

## Novedades

Una lámina de 0.3.0 y un paso nuevo en "Primeros pasos": "Protege tus datos" (elegir carpeta).

## Aceptación

1. Con la hora puesta en 14:30, el aviso diario no sale antes y sí después.
2. Un recordatorio nuevo trae la anticipación elegida.
3. El tema elegido se mantiene al reabrir.
4. Con carpeta elegida, un cambio deja la copia del día actualizada.
5. Restaurar una copia recupera los recordatorios y deja `data.antes-de-restaurar.json`.
6. Al actualizar desde 0.2.1 todo sigue igual y sale solo la novedad.

## Queda a criterio de quien construya

Estructura de componentes, textos finales, estilos y pruebas.
