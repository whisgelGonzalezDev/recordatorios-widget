# Categorías y diseño (0.2.0) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task, following the tests, code, QA flow of `~/CA-handbook/agents/sub-agents.md`. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Presentar la app desde la primera apertura, ordenar la pantalla por urgencia y administrar categorías con color e icono.

**Architecture:** Igual que la 0.1.0: reglas como funciones puras en `src/domain` probadas con Vitest, componentes React sin lógica de negocio y Rust solo para archivos y bandeja.

**Tech Stack:** Tauri 2, React, TypeScript, Vitest, CSS propio, `lucide-react`.

**Spec:** `docs/superpowers/specs/2026-12-22-categorias-diseno-design.md`

## Global Constraints

- No perder ni alterar datos de la 0.1.0. `data.v1.json` no se sobrescribe. Si la conversión falla, no se escribe nada.
- Textos en español. Tema claro y oscuro según Windows. Ventana de 420 x 600.
- Única dependencia nueva: `lucide-react`.
- Se mantienen las 78 pruebas; solo cambian las aserciones que dependan de la forma antigua de `AppData`.
- Comentarios de código solo para explicar por qué.

## Review Focus

1. Datos v1 con un registro cuya categoría no está en la lista, o repetida con otras mayúsculas: la conversión la agrega una sola vez.
2. Ya existe `data.v1.json`: se conserva el original.
3. Versiones `0.10.0` frente a `0.9.0`: se comparan por número, no como texto.
4. Renombrar `Pago` a `pago`: se permite, no cuenta como duplicado.
5. Se elimina o renombra la categoría filtrada: el filtro vuelve a "Todo".

---

### Task 1: Datos versión 2 y categorías

**Files:**
- Create: `src/domain/categories.ts`
- Modify: `src/domain/types.ts`, `src/domain/items.ts`, `src/storage.ts`, `src/useAppData.ts`, `src-tauri/src/storage.rs`, `src-tauri/src/lib.rs`
- Test: `src/domain/categories.test.ts`, `src/storage.test.ts`, `src/domain/items.test.ts`, pruebas en `storage.rs`

**Interfaces:**
- Produces:
  - `CategoryColor = 'blue'|'purple'|'green'|'red'|'amber'|'teal'|'pink'|'gray'`
  - `CategoryIcon = 'card'|'tv'|'tag'|'home'|'bolt'|'water'|'wifi'|'phone'|'car'|'health'|'education'|'shield'|'gym'|'gift'|'bank'|'cart'`
  - `Category { name: string; color: CategoryColor; icon: CategoryIcon }`
  - `Onboarding { seenRelease: string | null; baseRelease: string | null; doneSteps: string[]; checklistDismissed: boolean }`
  - `AppData { version: 2; categories: Category[]; onboarding: Onboarding; ...resto igual }`
  - `addCategory(data, category): { data: AppData } | { error: string }`
  - `updateCategory(data, name, category): { data: AppData } | { error: string }`
  - `deleteCategory(data, name): AppData`
  - `countByCategory(data, name): number`
  - `ensureCategory(categories: Category[], name: string): { name: string; categories: Category[] }`
  - `parseData(raw): AppData` (acepta v1 y v2); `needsBackup(raw: string | null): boolean`
  - Rust `backup(dir: &Path, name: &str) -> io::Result<()>`, comando `backup_data`

- [ ] **Step 1: Tests**
  - `emptyData()` trae `Pago` (blue, card), `Suscripción` (purple, tv), `Otro` (green, tag), `seenRelease` y `baseRelease` en `null`.
  - `parseData` de un v1 conserva todos los registros y ajustes, convierte las categorías, deja `seenRelease` y `baseRelease` en `'0.1.0'`, y cubre el caso 1 de Review Focus. `needsBackup` es verdadero solo con v1.
  - Versión 3, JSON truncado o v2 sin `onboarding` lanzan `DataError`.
  - Nombres vacíos o duplicados devuelven `error`; caso 4 de Review Focus.
  - Renombrar actualiza los registros y `lastPaid`; `Otro` no se renombra ni elimina, pero sí cambia color e icono.
  - `deleteCategory` pasa los registros a `Otro`.
  - `ensureCategory` reutiliza sin distinguir mayúsculas; si es nueva toma el primer color sin usar (o rota) e icono `tag`.
  - Rust: `backup` copia `data.json`; si el destino existe no lo cambia; sin `data.json` no falla.
- [ ] **Step 2:** `yarn test` y `cargo test` fallan.
- [ ] **Step 3:** Implementar. `useAppData` espera `backup_data('data.v1.json')` antes de permitir cualquier guardado; si falla, es error de carga.
- [ ] **Step 4:** `yarn test`, `yarn tsc --noEmit`, `cargo test` pasan.
- [ ] **Step 5:** Commit `Add data v2 with categories`.

### Task 2: Pantalla principal

**Files:**
- Create: `src/domain/home.ts`, `src/ui/TotalCard.tsx`, `src/ui/FilterChips.tsx`, `src/ui/ItemRow.tsx`, `src/ui/CategoryBadge.tsx`, `src/theme.css`
- Modify: `src/App.tsx`, `src/App.css`, `src/ui/ItemList.tsx`, `src/ui/ItemForm.tsx`, `package.json`
- Test: `src/domain/home.test.ts`

**Interfaces:**
- Consumes: Task 1
- Produces:
  - `groupItems(items, today): { overdue: Item[]; week: Item[]; later: Item[]; completed: Item[] }`
  - `totals(items, today, defaultCurrency): { byCurrency: { currency: string; total: number }[]; overdueCount: number; upcomingCount: number }`
  - `hiddenOverdue(items, today, filter: string | null): number`
  - `<CategoryBadge category size />`, usado también en Task 3

- [ ] **Step 1: Tests**
  - `week` es de 0 a 7 días; el día 8 va en `later`; cada grupo ordenado por fecha y nombre.
  - `totals` suma vencidos y 0 a 7 días, separa por moneda, usa la moneda por defecto si falta, redondea a 2 decimales, cuenta los sin monto y excluye completados.
  - `hiddenOverdue` es 0 sin filtro; con filtro cuenta los vencidos de otras categorías.
- [ ] **Step 2:** `yarn test src/domain/home.test.ts` falla.
- [ ] **Step 3:** Implementar y construir la pantalla según el spec. Eliminar pasa al formulario con confirmación. Se conserva la protección de doble clic de "Pagado". Iconos del encabezado con `title` y `aria-label`. El filtro cubre el caso 5 de Review Focus.
- [ ] **Step 4:** Pruebas y tipos pasan; en `yarn tauri dev` se revisa en claro y oscuro.
- [ ] **Step 5:** Commit `Redesign home screen`.

### Task 3: Administrar categorías

**Files:**
- Create: `src/ui/CategoryManager.tsx`, `src/ui/CategoryEditor.tsx`
- Modify: `src/App.tsx`, `src/ui/ItemForm.tsx`

**Interfaces:**
- Consumes: las funciones de `categories.ts`, `CategoryBadge`
- Produces: `<CategoryManager data onChange onClose />`

- [ ] **Step 1:** Lista con icono, nombre y cantidad; editor con nombre, 8 colores y 16 iconos; errores en línea; eliminar confirma diciendo cuántos registros pasan a `Otro`.
- [ ] **Step 2:** El formulario de registro elige categoría de la lista y permite escribir una nueva.
- [ ] **Step 3:** Verificar en la app: crear, renombrar, recolorear y eliminar con registros dentro.
- [ ] **Step 4:** Commit `Add category management`.

### Task 4: Láminas, primeros pasos y novedades

**Files:**
- Create: `src/domain/releases.ts`, `src/domain/onboarding.ts`, `src/ui/Slides.tsx`, `src/ui/Checklist.tsx`
- Modify: `src/App.tsx`, `src/useScheduler.ts`, `AGENTS.md`
- Test: `src/domain/onboarding.test.ts`

**Interfaces:**
- Consumes: `Onboarding`
- Produces:
  - `APP_RELEASE = '0.2.0'`
  - `RELEASES: { version: string; slides: Slide[]; steps: Step[] }[]`, `Slide { title; body; icon }`, `Step { id: 'create'|'test'|'import'|'category'|'autostart'; title; hint }`
  - `INTRO_SLIDES: Slide[]`
  - `pendingSlides(o: Onboarding): Slide[]`
  - `markSeen(data): AppData`, `completeStep(data, id): AppData`, `dismissChecklist(data): AppData`, `restartTour(data): AppData`
  - `visibleSteps(o: Onboarding): (Step & { done: boolean })[]`
  - `compareReleases(a: string, b: string): number`

- [ ] **Step 1: Tests**
  - Instalación nueva: 3 láminas de introducción y los 5 pasos.
  - `seenRelease '0.1.0'`: solo la lámina de novedades; pasos visibles `test` y `category`.
  - Tras `markSeen`, `pendingSlides` queda vacío y `seenRelease` es `'0.2.0'`.
  - `completeStep` no duplica y devuelve el mismo objeto si ya estaba.
  - `restartTour` vuelve a mostrar introducción y todos los pasos, sin tocar registros.
  - Caso 3 de Review Focus.
- [ ] **Step 2:** La prueba falla.
- [ ] **Step 3:** Implementar. Láminas con "Siguiente" y "Saltar". Con la lista vacía, los pasos ocupan la pantalla; con registros, tarjeta plegada y descartable. Sin pasos pendientes y sin registros, estado vacío con botón grande de agregar. Cada paso abre su función y se marca al completarla. "Probar aviso" pide permiso y envía un ejemplo. "Ver el recorrido de nuevo" en Ajustes.
- [ ] **Step 4:** Anotar en `AGENTS.md`: toda función visible agrega una entrada en `RELEASES`.
- [ ] **Step 5:** Pruebas y tipos pasan. Commit `Add onboarding and release notes`.

### Task 5: Versión 0.2.0 e instalador

**Files:**
- Modify: `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `README.md`

- [ ] **Step 1:** Versión `0.2.0` en los tres archivos; README con categorías y primeros pasos.
- [ ] **Step 2:** En la app, abrir con un `data.json` v1 de prueba: se crea `data.v1.json`, salen solo las novedades y están todos los registros.
- [ ] **Step 3:** `yarn tauri build` genera `Recordatorios_0.2.0_x64-setup.exe`; copiarlo a `dist/`.
- [ ] **Step 4:** Commit `Release 0.2.0`. El usuario instala encima de la 0.1.0 y confirma que conserva sus datos.
