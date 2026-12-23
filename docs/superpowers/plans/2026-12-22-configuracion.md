# Configuración y copia de seguridad (0.3.0) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task, following the tests, code, QA flow of `~/CA-handbook/agents/sub-agents.md`. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ajustar avisos y apariencia, y proteger los datos con copias manuales y automáticas.

**Architecture:** Reglas puras en `src/domain` probadas con Vitest; Rust solo lee, escribe y poda archivos; React muestra la pantalla de Ajustes.

**Tech Stack:** Tauri 2, React, TypeScript, Vitest, `tauri-plugin-dialog` (ya presente). Sin dependencias nuevas.

**Spec:** `docs/superpowers/specs/2026-12-22-configuracion-design.md`

## Global Constraints

- `version: 2` se mantiene; los ajustes que falten se completan al leer.
- Hora por defecto `09:00`; anticipación por defecto `3` (0 a 365); tema `system`.
- Nombre de copia `recordatorios-AAAA-MM-DD.json`; se conservan 10; solo se borran archivos con ese patrón.
- Un fallo de la copia automática nunca impide guardar `data.json`.
- Textos en español, sin términos técnicos.

## Review Focus

1. Carpeta elegida con archivos ajenos (incluido `recordatorios-viejo.json`): no se borran.
2. Se restaura una copia 0.1.0 (`version: 1`): se convierte y se acepta.
3. Se restaura una copia hecha en otra PC: la carpeta de copia y el inicio con Windows locales no cambian.
4. Hora guardada inválida (`"25:99"`): se usa `09:00`.
5. La carpeta elegida no existe: hay aviso visible y la app sigue funcionando.

---

### Task 1: Ajustes nuevos y hora del aviso

**Files:**
- Modify: `src/domain/types.ts`, `src/domain/items.ts`, `src/storage.ts`, `src/domain/notify.ts`, `src/import/parseRows.ts`, `src/ui/ItemForm.tsx`
- Test: `src/storage.test.ts`, `src/domain/notify.test.ts`, `src/import/parseRows.test.ts`, `src/domain/items.test.ts`

**Interfaces:**
- Produces: `Theme = 'system'|'light'|'dark'`; `Settings { defaultCurrency; autostart; dailyTime: string; defaultLeadDays: number; theme: Theme; backupDir: string | null; lastBackupDate: string | null }`
- `ItemForm` recibe `defaultLeadDays: number`.

- [ ] **Step 1: Tests:** datos sin los ajustes nuevos reciben los valores por defecto sin alterar los demás; caso 4; con `dailyTime '14:30'` el resumen no sale a las 14:29 y sí a las 14:30, y no se repite si ya salió hoy; una fila importada sin anticipación usa `defaultLeadDays`.
- [ ] **Step 2:** `yarn test` falla.
- [ ] **Step 3:** Implementar; `planNotification` compara minutos del día con `dailyTime`.
- [ ] **Step 4:** Pruebas y `yarn tsc --noEmit` pasan.
- [ ] **Step 5:** Commit `Add notification time and default lead settings`.

### Task 2: Copias y restauración

**Files:**
- Create: `src/domain/backup.ts`, `src/useAutoBackup.ts`, `src-tauri/src/backups.rs`
- Modify: `src-tauri/src/lib.rs`, `src/useAppData.ts`
- Test: `src/domain/backup.test.ts`, pruebas en `backups.rs`

**Interfaces:**
- Consumes: `parseData`, `Settings`
- Produces:
  - `backupFileName(today: string): string`
  - `backupContent(data: AppData): string` (sin los campos locales, para comparar cambios)
  - `restoreData(current: AppData, incoming: AppData): AppData`
  - Rust `write_backup(dir: &Path, name: &str, json: &str, keep: usize) -> io::Result<()>`; comandos `write_backup`, `read_backup(path)`, `save_before_restore()` (crea o reemplaza `data.antes-de-restaurar.json`)
  - `useAutoBackup(data, apply): { error: string | null }`

- [ ] **Step 1: Tests:** `restoreData` reemplaza recordatorios, categorías, moneda, hora, anticipación y tema; conserva `autostart`, `backupDir`, `lastBackupDate`, `onboarding` y `lastDailyDate`; deja `lastPaid` en `null`; casos 2 y 3. `backupContent` no cambia al variar solo `lastBackupDate`. Rust: escribe, reemplaza la del mismo día, con 11 fechas deja 10, caso 1, y falla si la carpeta no existe.
- [ ] **Step 2:** `yarn test` y `cargo test` fallan.
- [ ] **Step 3:** Implementar. La copia automática corre al cambiar `backupContent` o la carpeta; escribe de forma atómica; en éxito guarda `lastBackupDate`; en fallo expone `error` y reintenta cada hora.
- [ ] **Step 4:** Pruebas y tipos pasan.
- [ ] **Step 5:** Commit `Add manual and automatic backups`.

### Task 3: Pantalla de Ajustes y tema

**Files:**
- Create: `src/ui/SettingsScreen.tsx`, `src/useTheme.ts`
- Modify: `src/App.tsx`, `src/App.css`, `src-tauri/capabilities/default.json` (si el selector de carpeta lo pide)

**Interfaces:**
- Consumes: Task 1 y 2
- Produces: `<SettingsScreen data onChange onTestNotification onRestartTour onBack backupError />`; `useTheme(theme: Theme)` pone `data-theme` en `<html>`.

- [ ] **Step 1:** Pantalla según el spec, sacada de `App.tsx`; cambios al momento, moneda al salir del campo.
- [ ] **Step 2:** Las variables oscuras aplican con `data-theme="dark"`, o con `system` y Windows oscuro; `color-scheme` acompaña.
- [ ] **Step 3:** Restaurar: elegir archivo, validar, confirmar con fecha y cantidades, guardar lo actual y reemplazar. Error de copia visible en inicio con acceso a Ajustes (caso 5).
- [ ] **Step 4:** Verificar en la app cada control y los tres temas.
- [ ] **Step 5:** Commit `Add settings screen and theme`.

### Task 4: Novedades, versión e instalador

**Files:**
- Modify: `src/domain/releases.ts`, `src/domain/onboarding.ts`, `src/App.tsx`, `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `README.md`
- Test: `src/domain/onboarding.test.ts`

**Interfaces:**
- Produces: `StepId` suma `'backup'`; release `0.3.0` con una lámina y el paso "Protege tus datos".

- [ ] **Step 1: Tests:** quien viene de 0.2.1 ve solo la lámina 0.3.0; instalación nueva tiene 6 pasos; el paso `backup` se marca al elegir carpeta.
- [ ] **Step 2:** La prueba falla; implementar; pasa.
- [ ] **Step 3:** Versión `0.3.0`, README, `yarn tauri build`, copiar a `dist/`.
- [ ] **Step 4:** Commit `Release 0.3.0`; PR apilado sobre `feature/categorias-diseno`.
