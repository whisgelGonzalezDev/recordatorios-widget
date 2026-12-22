# recordatorios-widget

App de bandeja (Tauri 2 + React + TypeScript) para Windows 10 y 11 que avisa de pagos y suscripciones por vencer.

## Comandos
- `yarn test`: Vitest
- `yarn tsc --noEmit`: tipos
- `cargo test --manifest-path src-tauri/Cargo.toml`: pruebas de Rust
- `yarn tauri dev` / `yarn tauri build`

## Reglas
- Lógica en `src/domain` como funciones puras; Rust solo para bandeja, arranque y archivos.
- Diseño y plan en `docs/superpowers/`.

## Novedades
- Toda funcion visible agrega su entrada (version, lamina y paso opcional) en `src/domain/releases.ts`.
