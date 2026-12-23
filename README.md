# Recordatorios

App de bandeja para Windows 10 y 11 que avisa de pagos y suscripciones por vencer. Los datos quedan en la PC.

## Instalar
Ejecutar `Recordatorios_<versión>_x64-setup.exe`. La app queda junto al reloj y arranca con Windows (se desactiva en Ajustes). Para cerrarla, "Salir" en el menú del icono.

## Carga en masa
1. `Importar` > `Descargar plantilla`.
2. Llenarla (fechas `DD/MM/AAAA`; "Se repite": No, Semanal, Mensual, Anual) y borrar la fila de ejemplo.
3. Elegir el archivo (`.xlsx` o `.csv`), revisar la vista previa e importar.

## Categorias y primeros pasos
Cada categoria tiene color e icono y se administra desde el boton de figuras. La primera vez la app muestra un recorrido; despues de actualizar, solo las novedades. Se puede repetir desde Ajustes.

Al actualizar desde 0.1.0 se guarda una copia de los datos en `data.v1.json`.

## Ajustes y copias
En Ajustes se cambia la hora del aviso, la anticipacion, el tema y la moneda. La copia automatica guarda en la carpeta elegida un archivo por dia con cambios y conserva 10. Restaurar deja antes lo actual en `data.antes-de-restaurar.json`.

## Avisos por correo
En Ajustes, Correo: la app entrega un programa de Google Apps Script (`src/mail/script.js`) que lee la copia automatica en Google Drive y envia un correo diario. La activacion la hace cada persona en su cuenta. Tambien avisa a las personas marcadas en cada recordatorio, solo de lo suyo; al actualizar la app hay que volver a pegar el programa.

## Desarrollo
Requiere Node, yarn, Rust y las Build Tools de Visual Studio con C++.

- `yarn tauri dev`
- `yarn test`, `yarn tsc --noEmit`, `cargo test --manifest-path src-tauri/Cargo.toml`
- `yarn tauri build`: genera el instalador en `src-tauri/target/release/bundle/nsis/`
