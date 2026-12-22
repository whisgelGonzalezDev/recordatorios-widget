# Recordatorios

App de bandeja para Windows 10 y 11 que avisa de pagos y suscripciones por vencer. Los datos quedan en la PC.

## Instalar
Ejecutar `Recordatorios_<versión>_x64-setup.exe`. La app queda junto al reloj y arranca con Windows (se desactiva en Ajustes). Para cerrarla, "Salir" en el menú del icono.

## Carga en masa
1. `Importar` > `Descargar plantilla`.
2. Llenarla (fechas `DD/MM/AAAA`; "Se repite": No, Semanal, Mensual, Anual) y borrar la fila de ejemplo.
3. Elegir el archivo (`.xlsx` o `.csv`), revisar la vista previa e importar.

## Desarrollo
Requiere Node, yarn, Rust y las Build Tools de Visual Studio con C++.

- `yarn tauri dev`
- `yarn test`, `yarn tsc --noEmit`, `cargo test --manifest-path src-tauri/Cargo.toml`
- `yarn tauri build`: genera el instalador en `src-tauri/target/release/bundle/nsis/`
