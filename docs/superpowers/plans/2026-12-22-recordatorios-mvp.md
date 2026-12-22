# Recordatorios MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task, following the tests, code, QA flow of `~/CA-handbook/agents/sub-agents.md`. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** App de bandeja para Windows 10 y 11 que avisa de pagos y suscripciones por vencer y permite cargarlos en masa.

**Architecture:** Toda la lógica vive en TypeScript como funciones puras probadas con Vitest; la ventana oculta sigue viva y revisa los avisos cada minuto. Rust queda reducido a la bandeja, el arranque y la lectura y escritura de archivos.

**Tech Stack:** Tauri 2, React, TypeScript, Vite, Vitest, yarn, exceljs 4.4, papaparse 5.7, plugins de Tauri `notification`, `autostart`, `single-instance` y `dialog`.

**Spec:** `docs/superpowers/specs/2026-12-22-recordatorios-mvp-design.md`

## Global Constraints

- Windows 10 y Windows 11. Instalador NSIS; WebView2 con `downloadBootstrapper`.
- Datos solo en la PC. Sin red, cuentas ni servidor.
- Textos de la interfaz, mensajes de error y notificaciones en español.
- Fechas sin hora, como texto `AAAA-MM-DD` en hora local. Nunca `toISOString()` para obtener el día.
- Anticipación por defecto: 3 días. Resumen diario: como máximo uno, a partir de las 9:00.
- Gestor de paquetes: yarn. Hook `.husky/pre-push` con `tsc --noEmit`, `vitest run` y `cargo test`.
- Ramas `feature/*`; nunca push a `main`.
- Comentarios de código solo para explicar por qué.

## Tipos compartidos (`src/domain/types.ts`)

- `Repeat = 'none' | 'weekly' | 'monthly' | 'yearly'`
- `Item { id: string; name: string; category: string; dueDate: string; anchorDay: number; repeat: Repeat; amount?: number; currency?: string; leadDays: number; notes: string; completed: boolean; pendingAnnounce: boolean }`
- `Draft = Omit<Item, 'id' | 'anchorDay' | 'completed' | 'pendingAnnounce'>`
- `Settings { defaultCurrency: string; autostart: boolean }` (inicial: `'USD'`, `true`)
- `AppData { version: 1; items: Item[]; categories: string[]; settings: Settings; lastPaid: Item | null; lastDailyDate: string | null }` (categorías iniciales: `Pago`, `Suscripción`, `Otro`)

## Review Focus

1. Archivo de datos dañado: la app muestra el error y no lo sobrescribe (Task 3).
2. CSV guardado por Excel en español (Windows-1252, separado por `;`): acentos correctos (Task 5).
3. Fila de ejemplo de la plantilla sin borrar: no se importa (Task 5).
4. Montos con coma decimal (`1.234,56`): se leen bien (Task 5).
5. PC suspendida varios días: al reanudar sale un solo resumen, no uno por día perdido (Task 4).

---

### Task 1: Base del proyecto

**Files:**
- Create: andamiaje Tauri 2 `react-ts` en la raíz (`package.json`, `src/`, `src-tauri/`), `vitest.config.ts`, `.husky/pre-push`, `.gitignore`, `AGENTS.md`, `docs/context.md`

**Interfaces:**
- Produces: `yarn test`, `yarn tsc --noEmit`, `yarn tauri dev`, `yarn tauri build`

- [ ] **Step 1:** Instalar Rust (`winget install Rustlang.Rustup`) y las Build Tools de Visual Studio con la carga de C++. Requiere el visto bueno del usuario antes de instalar. Verificar: `cargo --version` responde.
- [ ] **Step 2:** Generar el andamiaje con `yarn create tauri-app` en una carpeta temporal y moverlo a la raíz sin tocar `docs/`. `productName`: `Recordatorios`; `identifier`: `com.codeaver.recordatorios`.
- [ ] **Step 3:** Agregar Vitest, husky (script `prepare`), `AGENTS.md` con los comandos y `docs/context.md` con un resumen del spec.
- [ ] **Step 4:** Verificar: `yarn tsc --noEmit` sin errores y `yarn tauri dev` abre la ventana.
- [ ] **Step 5:** Commit `Scaffold Tauri app`.

### Task 2: Fechas y vencimientos

**Files:**
- Create: `src/domain/types.ts`, `src/domain/dates.ts`, `src/domain/items.ts`
- Test: `src/domain/dates.test.ts`, `src/domain/items.test.ts`

**Interfaces:**
- Produces:
  - `todayISO(now: Date): string`
  - `daysBetween(from: string, to: string): number`
  - `addPeriod(date: string, repeat: Exclude<Repeat,'none'>, anchorDay: number): string`
  - `status(item: Item, today: string): 'completed' | 'overdue' | 'today' | 'alert' | 'upcoming'`
  - `emptyData(): AppData`
  - `addItems(data: AppData, drafts: Draft[]): AppData`
  - `updateItem(data: AppData, id: string, draft: Draft): AppData`
  - `deleteItem(data: AppData, id: string): AppData`
  - `payItem(data: AppData, id: string): AppData`
  - `undoPaid(data: AppData): AppData`

- [ ] **Step 1: Tests**
  - `addPeriod('2027-01-31','monthly',31)` es `2027-02-28`; aplicado otra vez es `2027-03-31`.
  - `addPeriod('2028-02-29','yearly',29)` es `2029-02-28`; `addPeriod('2031-02-28','yearly',29)` es `2032-02-29`.
  - Semanal suma 7 días y cruza de año.
  - `todayISO` a las 23:30 locales devuelve el día local.
  - `status`: `overdue` si es anterior a hoy, `today` si es hoy, `alert` si faltan `leadDays` o menos, `upcoming` si faltan más.
  - `payItem`: sin repetición queda `completed`; con repetición avanza desde `dueDate`, no desde hoy.
  - `undoPaid` restaura el registro y deja `lastPaid` en `null`; editar o eliminar ese registro también lo deja en `null`.
  - `addItems` asigna `id`, `anchorDay` del día de `dueDate`, `pendingAnnounce: true` y crea la categoría nueva sin duplicar por mayúsculas.
  - `updateItem` recalcula `anchorDay` solo si cambia `dueDate`.
- [ ] **Step 2:** `yarn test src/domain` falla.
- [ ] **Step 3:** Implementar; todas las funciones devuelven datos nuevos sin mutar la entrada.
- [ ] **Step 4:** `yarn test src/domain` pasa.
- [ ] **Step 5:** Commit `Add due date and item rules`.

### Task 3: Guardado, lista y formulario

**Files:**
- Create: `src-tauri/src/storage.rs`, `src/storage.ts`, `src/useAppData.ts`, `src/ui/ItemList.tsx`, `src/ui/ItemForm.tsx`
- Modify: `src/App.tsx`, `src-tauri/src/lib.rs`
- Test: pruebas en `storage.rs`, `src/storage.test.ts`

**Interfaces:**
- Consumes: Task 2
- Produces:
  - Rust `load(dir: &Path) -> io::Result<Option<String>>`, `save(dir: &Path, json: &str) -> io::Result<()>`; comandos `load_data`, `save_data`
  - `parseData(raw: string | null): AppData` (lanza `DataError` si no es válido)
  - `useAppData(): { data: AppData | null; error: string | null; apply(change: (d: AppData) => AppData): void }`

- [ ] **Step 1: Tests**
  - Rust: `load` en carpeta vacía es `None`; `save` y luego `load` devuelve lo mismo; un segundo `save` deja el contenido anterior en `data.json.bak`; no queda `data.json.tmp`.
  - TS: `parseData(null)` es `emptyData()`; JSON truncado o sin `version: 1` lanza `DataError`.
- [ ] **Step 2:** `cargo test` y `yarn test src/storage.test.ts` fallan.
- [ ] **Step 3:** Implementar. `save` escribe `data.json.tmp` y renombra sobre `data.json` en la carpeta de datos de la app. `apply` encola los guardados en orden y muestra el error si fallan. Con `DataError` no se guarda nada y se muestra la ruta del archivo.
- [ ] **Step 4:** Interfaz: lista ordenada por fecha, vencidos primero, completados en sección plegada. Fila con nombre, categoría, cuándo vence, monto y botón `Pagado`. Agregar, editar, eliminar con confirmación, botón `Deshacer` mientras exista `lastPaid`, moneda por defecto editable. Nombre, categoría, fecha y repetición obligatorios.
- [ ] **Step 5:** Verificar: tests pasan; en `yarn tauri dev` se crea un registro, se cierra la app, se abre y sigue ahí.
- [ ] **Step 6:** Commit `Add persistence, item list and form`.

### Task 4: Bandeja, arranque y avisos

**Files:**
- Create: `src/domain/notify.ts`, `src/useScheduler.ts`, `src-tauri/src/tray.rs`, `src-tauri/icons/tray.png`, `src-tauri/icons/tray-alert.png`
- Modify: `src-tauri/src/lib.rs`, `src-tauri/tauri.conf.json`, `src-tauri/capabilities/default.json`, `src/App.tsx`
- Test: `src/domain/notify.test.ts`

**Interfaces:**
- Consumes: Tasks 2 y 3
- Produces:
  - `planNotification(data: AppData, now: Date): { message: { title: string; body: string } | null; data: AppData }`
  - `hasUrgent(data: AppData, today: string): boolean`
  - comando Rust `set_tray_alert(alert: bool)`

- [ ] **Step 1: Tests**
  - Antes de las 9:00 sin registros nuevos: sin mensaje.
  - Desde las 9:00 con registros en aviso y `lastDailyDate` distinto de hoy: un resumen y `lastDailyDate` = hoy; una segunda llamada: sin mensaje.
  - Registro con `pendingAnnounce` en aviso, antes de las 9:00 o después del resumen: mensaje solo con los nuevos.
  - Tras cualquier llamada ningún registro conserva `pendingAnnounce`.
  - Varios días sin revisar: un solo mensaje.
  - Los completados no aparecen.
  - Si no hay nada que cambiar, devuelve el mismo objeto `data` recibido (evita un ciclo de guardado y revisión).
  - Título `Recordatorios: N por atender`; cuerpo de hasta 4 líneas `Nombre: vence hoy | venció hace N día(s) | vence en N día(s)`, ordenadas por fecha, más `y N más`.
  - `hasUrgent` es verdadero solo con un no completado vencido o que vence hoy.
- [ ] **Step 2:** `yarn test src/domain/notify.test.ts` falla.
- [ ] **Step 3:** Implementar `planNotification`. `useScheduler` la ejecuta al cargar, al cambiar los datos y cada 60 s; pide permiso de notificación si falta y actualiza el icono.
- [ ] **Step 4:** Bandeja: clic izquierdo muestra u oculta la ventana; menú `Abrir` y `Salir`. Cerrar la ventana la oculta. `single-instance` registrado primero y muestra la ventana. Ventana de 420 x 600 creada oculta; se muestra salvo con `--hidden`.
- [ ] **Step 5:** `autostart` con argumento `--hidden`, sincronizado con `settings.autostart` solo en compilación de producción; casilla en la interfaz.
- [ ] **Step 6:** Verificar: tests pasan; con la ventana cerrada más de 5 minutos, un registro en aviso notifica a la hora esperada y el icono cambia.
- [ ] **Step 7:** Commit `Add tray, autostart and notifications`.

### Task 5: Importación y plantilla

**Files:**
- Create: `src/import/readFile.ts`, `src/import/parseRows.ts`, `src/import/template.ts`, `src/ui/ImportDialog.tsx`
- Modify: `src-tauri/src/lib.rs` (comando `write_file(path, bytes)` y plugin `dialog`), `src-tauri/capabilities/default.json`, `src/App.tsx`
- Test: `src/import/readFile.test.ts`, `src/import/parseRows.test.ts`, `src/import/template.test.ts`

**Interfaces:**
- Consumes: `Draft`, `AppData`, `addItems`
- Produces:
  - `RawRow { row: number; cells: Record<string, string | number | Date | null> }`
  - `readFile(name: string, bytes: ArrayBuffer): Promise<RawRow[]>` (lanza `ImportError`)
  - `parseRows(rows: RawRow[], data: AppData): { valid: Draft[]; duplicates: { row: number; draft: Draft }[]; errors: { row: number; reason: string }[] }`
  - `buildTemplate(): Promise<Uint8Array>`

- [ ] **Step 1: Tests**
  - Columnas `Nombre, Categoría, Próxima fecha, Se repite, Monto, Moneda, Avisar antes, Notas`; el encabezado se reconoce sin distinguir mayúsculas ni acentos; si falta una obligatoria, `ImportError` que la nombra.
  - CSV con `,` y con `;`; CSV en Windows-1252 conserva `Suscripción`.
  - Archivo que no es `.xlsx` ni `.csv`, ilegible o sin filas: `ImportError`.
  - Excel: celda de fecha da el mismo día en cualquier zona horaria; celda con fórmula usa el resultado.
  - Fecha `5/1/2027` y `05/01/2027` es `2027-01-05`; `31/02/2027` y `2027-13-01` son error.
  - `Se repite`: `No, Semanal, Mensual, Anual` sin distinguir mayúsculas; otro valor es error.
  - Monto `1.234,56`, `1,234.56`, `10,5` y `$ 10` se leen; `abc` y negativos son error; vacío queda sin monto.
  - `Moneda` vacía con monto usa la de ajustes; `Avisar antes` vacío es 3, y debe ser entero mayor o igual a 0.
  - Filas vacías se ignoran; la fila `Ejemplo (borra esta fila)` se ignora.
  - Duplicado (mismo nombre, categoría y fecha, sin distinguir mayúsculas) contra los datos o dentro del archivo va a `duplicates`.
  - Cada error trae el número de fila del archivo y el motivo en español.
  - `buildTemplate` vuelve a leerse con `readFile` y `parseRows` sin errores y con 0 válidas.
- [ ] **Step 2:** `yarn test src/import` falla.
- [ ] **Step 3:** Implementar con exceljs y papaparse. CSV: decodificar UTF-8 estricto y, si falla, Windows-1252.
- [ ] **Step 4:** Interfaz: `Descargar plantilla` (diálogo de guardar) e `Importar` (selector de archivo), vista previa con válidas, duplicados desmarcados y errores; `Importar N` llama una sola vez a `addItems`; `Cancelar` no cambia nada.
- [ ] **Step 5:** Verificar: tests pasan; descargar la plantilla, llenarla en Excel con una fila mala e importarla muestra la vista previa y genera una sola notificación.
- [ ] **Step 6:** Commit `Add bulk import and template`.

### Task 6: Instalador y aceptación

**Files:**
- Modify: `src-tauri/tauri.conf.json`
- Create: `README.md`

- [ ] **Step 1:** `bundle.targets`: `["nsis"]`; instalador en español; `webviewInstallMode`: `downloadBootstrapper`.
- [ ] **Step 2:** `yarn tauri build` genera el `.exe` del instalador.
- [ ] **Step 3:** En Windows 11, instalar y recorrer los 5 criterios de aceptación del spec, incluido reiniciar la sesión y ver que las notificaciones salen con el nombre `Recordatorios`.
- [ ] **Step 4:** El usuario repite el recorrido en un Windows 10 (otra PC o máquina virtual). Sin esto, Windows 10 queda sin verificar y se dice así.
- [ ] **Step 5:** README con instalación, uso de la plantilla y comandos. Commit `Add installer configuration and README`.
