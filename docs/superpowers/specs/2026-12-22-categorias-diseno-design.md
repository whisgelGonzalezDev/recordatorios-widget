# Categorías y diseño: diseño de la tanda 2 (versión 0.2.0)

## Intención

La app abre hoy en un tablero vacío con un botón en la esquina y se siente demasiado simple. Debe explicar lo que sabe hacer desde la primera apertura, mostrar de un vistazo lo que urge y dejar organizar por categorías.

## Objetivos

- Primera apertura que presente las funciones y nunca un tablero vacío.
- Mecanismo de novedades que crezca con cada función nueva.
- Pantalla principal por urgencia, con el total de lo cercano.
- Categorías administrables, con color e icono.
- Un diseño más cuidado, en tema claro y oscuro según Windows.

## Fuera de esta tanda

Ajustes nuevos (tanda 3), correos (tanda 4), calendario, campos propios, presupuestos y conversión de monedas.

## Qué sería un fracaso

- Perder o alterar datos de la versión 0.1.0 al actualizar.
- Que la presentación estorbe: no poder saltarla, o que se repita en cada actualización.
- Que un vencido quede fuera de la vista por un filtro sin que se note.

## Primera apertura y novedades

- Instalación nueva: tres láminas (avisos; icono junto al reloj y arranque con Windows; carga en masa) con "Siguiente" y "Saltar".
- Después, con la lista vacía, "Primeros pasos": crear el primer recordatorio, probar un aviso, cargar desde Excel, personalizar una categoría, revisar el arranque con Windows. Cada paso abre la función y se marca al completarla.
- Con registros, la lista de pasos queda como una tarjeta plegada al final, que se puede descartar.
- "Probar aviso" envía una notificación de ejemplo sin tocar los datos.
- Quien ya usaba la 0.1.0 ve solo una lámina "Novedades" (categorías y nueva pantalla) y los pasos nuevos.
- Cada función futura agrega una entrada (versión, lámina y paso opcional) en un único registro; la app muestra solo lo posterior a lo ya visto. Se anota como regla en `AGENTS.md`.
- Desde Ajustes: "Ver el recorrido de nuevo".

## Pantalla principal

- Encabezado con agregar, importar, categorías y ajustes, como iconos con nombre al pasar el cursor.
- Tarjeta de total: lo vencido más lo que vence de hoy a 7 días, un total por moneda, y cuántos son vencidos y próximos. Los que no tienen monto se cuentan pero no suman. No cambia con el filtro.
- Filtros: "Todo" y cada categoría que tenga registros. Si un filtro oculta algún vencido, se avisa y se puede volver a "Todo" desde ese aviso.
- Grupos: Vencido, Esta semana (0 a 7 días), Más adelante, y Completados plegado.
- Fila: icono y color de la categoría, nombre, cuándo vence, monto y botón de "Pagado". Pulsar la fila abre la edición; eliminar está dentro, con confirmación.
- Se mantienen "Deshacer" y la protección contra doble clic.
- Ventana de 420 x 600.

## Categorías

- Cada una tiene nombre, color (8 fijos) e icono (unos 16 fijos).
- Crear, editar y eliminar. Los nombres no se repiten, sin distinguir mayúsculas.
- Renombrar actualiza sus registros. Eliminar pide confirmación, dice cuántos registros tiene y los pasa a "Otro".
- "Otro" se puede recolorear, pero no renombrar ni eliminar.
- Una categoría nueva escrita en el formulario o llegada por importación recibe un color libre y un icono genérico.
- Iniciales: Pago (azul, tarjeta), Suscripción (morado, pantalla), Otro (verde, etiqueta).

## Datos y actualización

- El archivo pasa a `version: 2`: las categorías dejan de ser texto y guardan color e icono; se añade lo ya visto de novedades y pasos.
- La primera vez se convierte la versión 1 y se conserva una copia `data.v1.json` que no se sobrescribe.
- Si la conversión falla, no se escribe nada y se muestra el error.
- El instalador 0.2.0 se instala encima del anterior. Volver a 0.1.0 requiere restaurar la copia.
- La plantilla de importación no cambia.

## Enfoques considerados

| Enfoque | A favor | En contra |
|---|---|---|
| CSS propio más librería de iconos (elegido) | Liviano, fiel a los bocetos, no rehace lo que funciona | Diálogos y animaciones a mano |
| Tailwind con shadcn/ui | Acabado pulido | Reescribir las pantallas |
| Mantine | Ajustes rápidos | Más pesada, aire genérico |

Iconos: `lucide-react`. Los emojis de los bocetos eran solo de relleno.

## Criterios de aceptación

1. Una instalación nueva muestra las láminas y luego "Primeros pasos"; "Saltar" funciona.
2. Actualizar desde 0.1.0 conserva todos los registros y muestra solo "Novedades", una vez.
3. El total suma vencidos y próximos 7 días, separado por moneda.
4. Renombrar y eliminar categorías actualiza los registros sin perder ninguno.
5. Con un filtro que oculta un vencido, aparece el aviso.

## Queda a criterio de quien construye

Paleta exacta, iconos concretos, textos de las láminas, animaciones, estructura de componentes y pruebas.
