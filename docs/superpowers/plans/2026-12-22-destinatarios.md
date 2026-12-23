# Avisos a otras personas (0.5.0): plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans, inline, with one final independent review.

**Goal:** que las personas marcadas en un recordatorio reciban un correo solo con lo suyo.
**Architecture:** la app guarda personas y marcas y las incluye en la copia de Drive; el programa de Apps Script envía desde la cuenta del dueño.
**Spec:** `docs/superpowers/specs/2026-12-22-destinatarios-design.md`

## Global Constraints
- Textos en español. Datos siguen en `version: 2`; los campos nuevos son opcionales al leer.
- El programa solo lee Drive y no pide permisos nuevos.
- Una persona nunca recibe notas, ni recordatorios no marcados para ella, ni correos de otras.
- El correo del dueño no cambia.

## Review Focus
- Una dirección con coma, punto y coma o espacios no se usa (MailApp enviaría a varias).
- Dos personas con el mismo correo (copia editada): no se agregan desde la app.
- Marca que apunta a una persona borrada: se ignora sin error.
- El programa corre cada hora: nada se repite, y una ejecución perdida no pierde el aviso.
- Copia de una versión anterior (sin `people`): el programa y la app funcionan igual que antes.

## Task 1: personas en los datos
**Files:** create `src/domain/people.ts`, `people.test.ts`; modify `types.ts`, `items.ts`, `storage.ts`, `backup.ts` y sus pruebas.
**Interfaces:** `Person {id; name; email}`; `AppData.people: Person[]`; `Item.notify?: string[]` (ids).
`isEmail(value: string): boolean` (`^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$`); `savePerson(data, {id?, name, email}): {data} | {error: string}`; `removePerson(data, id): AppData`.
**Tests:** recorta espacios; rechaza nombre vacío, correo inválido y repetido sin distinguir mayúsculas; quitar desmarca en `items` y `lastPaid`; `parseData` sin `people` da `[]` y descarta entradas inválidas; `backupContent` cambia al agregar persona; `restoreData` con copia sin personas conserva las actuales; `updateItem` guarda `notify` sin activar `pendingAnnounce`.
Commit `Add people to reminder data`.

## Task 2: envío a otras personas
**Files:** `src/mail/script.js`, `script.test.ts`.
**Interfaces:** `peopleMails(data, today, states): {mails: {person, items, subject, body}[], states}`; estado por persona `{day, sent: {"itemId|dueDate": 'aviso'|'hoy'}}`, guardado en la propiedad `p:<personId>`.
Reglas: pendiente si no está completado y `0 <= días <= leadDays`; etapa `hoy` si días es 0, si no `aviso`; se envía si esa etapa (o `hoy`) no consta. Con `day` igual a hoy solo sale si hay una etapa `hoy` sin enviar. Misma hora diaria e interruptor que el dueño, independiente de `ultimoEnvio`. El estado se reconstruye solo con marcas vigentes; se borran propiedades de personas que ya no están.
Asunto: `Recordatorio: <nombre> vence hoy|el DD/MM` o `Recordatorio: N pagos por vencer`. Cuerpo: `Hola <persona>,`, una línea por recordatorio (nombre, cuándo, fecha, monto), sin notas.
Un envío que falla se captura, no detiene los demás, marca el día y se informa al dueño en un solo correo. `activar` añade `Puede avisar a N personas.`
**Tests:** cada persona solo lo suyo y sin notas; aviso, silencio y luego `hoy`; vencido y pagado no salen; nueva fecha vuelve a avisar; marcado tarde que vence hoy sale; dirección con coma se omite; fallo de una no detiene a otra; interruptor apagado no envía; el dueño ya avisado no impide enviar a otros.
Commit `Email people about their own reminders`.

## Task 3: interfaz
**Files:** create `src/ui/PeopleList.tsx`; modify `EmailGuide.tsx`, `ItemForm.tsx`, `App.tsx`, `App.css`.
Lista en la sección Correo (agregar, editar, quitar con confirmación). `ItemForm` recibe `people: Person[]` y muestra "Avisar también a" solo si hay alguna. Con personas y el paso `people` sin confirmar, la guía muestra: pegar el programa nuevo en el mismo proyecto, ejecutar `activar`, y botón "El correo de prueba dice cuántas personas", que completa el paso.
Commit `Add people to settings and reminder form`.

## Task 4: versión y entrega
`StepId` y `STEP_ORDER` suman `people`; entrada `0.5.0` en `releases.ts` (lámina "Avisa a otras personas", icono `users`; paso "Avisa a otras personas") con pruebas de recorrido actualizadas; versión 0.5.0 en los tres archivos; README; revisión independiente, correcciones, instalador en `dist/`, PR (base `main`, o sobre `feature/correos` si el PR 4 sigue abierto).
