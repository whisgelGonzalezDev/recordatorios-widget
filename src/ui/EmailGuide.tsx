import { useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { completeStep } from '../domain/onboarding';
import type { AppData } from '../domain/types';
import { PeopleList } from './PeopleList';
import script from '../mail/script.js?raw';

interface Props {
  data: AppData;
  onChange: (change: (d: AppData) => AppData) => void;
  onChooseFolder: () => void;
}

export function EmailGuide({ data, onChange, onChooseFolder }: Props) {
  const { emailAlerts, backupDir, lastBackupDate } = data.settings;
  const [note, setNote] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [manual, setManual] = useState(false);
  const confirmed = data.onboarding.doneSteps.includes('email');
  const needsUpdate = data.people.length > 0 && !data.onboarding.doneSteps.includes('people');

  const setEnabled = (value: boolean) =>
    onChange((d) => ({ ...d, settings: { ...d.settings, emailAlerts: value } }));

  async function copyScript() {
    try {
      await navigator.clipboard.writeText(script);
      setManual(false);
      setNote('Programa copiado. Ahora abre Google y pégalo.');
    } catch {
      // Without clipboard access the person can still copy it by hand.
      setManual(true);
      setNote('Haz clic en el cuadro de abajo y pulsa Ctrl + C.');
    }
  }

  function openGoogle() {
    void invoke('open_script_page').catch(() => setNote('Abre script.google.com en tu navegador.'));
  }

  return (
    <section className="settings-section">
      <h2 className="group-title">Correo</h2>
      <label className="settings-checkbox">
        <input type="checkbox" checked={emailAlerts} onChange={(e) => setEnabled(e.currentTarget.checked)} />
        <span>Avisarme por correo</span>
      </label>

      {!emailAlerts ? (
        <p className="settings-help">
          Un correo al día a tu Gmail con lo que hay que atender, aunque la PC esté apagada.
        </p>
      ) : backupDir === null ? (
        <>
          <p className="settings-help">
            Primero elige una carpeta que esté dentro de <b>Google Drive</b>: de ahí se leen tus datos.
          </p>
          <button type="button" className="btn btn-primary" onClick={onChooseFolder}>Elegir carpeta</button>
        </>
      ) : (
        <>
          <p className="settings-help">
            Comprueba que esta carpeta sea de Google Drive: <b className="settings-path">{backupDir}</b>
            {lastBackupDate === null && '. Aún no tiene ninguna copia.'}
          </p>
          {data.items.length === 0 && (
            <p className="settings-help"><b>Agrega al menos un recordatorio antes de activarlo.</b></p>
          )}
          <details className="email-steps" open={!confirmed || needsUpdate}>
            <summary>{confirmed ? 'Ver los pasos de nuevo' : 'Actívalo (solo una vez)'}</summary>
            <ol>
              <li>Toca <b>Copiar programa</b>.</li>
              <li>Toca <b>Abrir Google</b> y entra con tu Gmail. La primera vez pulsa <b>Nuevo proyecto</b>; si ya lo hiciste, abre ese mismo proyecto.</li>
              <li>Borra lo que aparezca, pega (Ctrl + V) y pulsa <b>Guardar</b>.</li>
              <li>Arriba elige <b>activar</b> y pulsa <b>Ejecutar</b>.</li>
              <li>
                Google pedirá permiso. Como el programa es tuyo, dirá que <b>no está verificado</b>:
                pulsa <b>Configuración avanzada</b> e <b>Ir a (el proyecto)</b>, marca <b>todas las casillas</b> y pulsa <b>Continuar</b> o <b>Permitir</b>.
              </li>
              <li>Te llegará un correo de prueba.</li>
            </ol>
            <p className="settings-help">
              Google pedirá acceso a tus archivos de Drive y a enviar correo. El programa solo lee las
              copias de Recordatorios, y escribe a ti y a las personas que marques.
            </p>
            <div className="guide-actions">
              <button type="button" className="btn btn-primary" onClick={() => void copyScript()}>
                Copiar programa
              </button>
              <button type="button" className="btn" onClick={openGoogle}>Abrir Google</button>
            </div>
            {note !== null && <p className="settings-help" role="status">{note}</p>}
            {manual && (
              <textarea
                className="email-script"
                readOnly
                rows={4}
                aria-label="Programa"
                value={script}
                onFocus={(e) => e.currentTarget.select()}
              />
            )}
          </details>

          {!confirmed && (
            <div className="guide">
              <strong>¿Te llegó el correo de prueba?</strong>
              <div className="guide-actions">
                <button type="button" className="btn btn-primary" onClick={() => onChange((d) => completeStep(d, 'email'))}>
                  Sí, llegó
                </button>
                <button type="button" className="btn" onClick={() => setFailed(true)}>No llegó</button>
              </div>
              {failed && (
                <ul className="email-help">
                  <li>Mira en <b>Spam</b> y en <b>Promociones</b>.</li>
                  <li>Espera a que Google Drive termine de sincronizar y pulsa <b>Ejecutar</b> otra vez.</li>
                  <li>Si Google muestra un mensaje en rojo, ahí dice qué falta.</li>
                </ul>
              )}
            </div>
          )}
          <PeopleList data={data} onChange={onChange} />

          <p className="settings-help">
            La app no puede comprobar que Google siga enviando. Si dejan de llegar, repite el paso 4.
          </p>
        </>
      )}
    </section>
  );
}
