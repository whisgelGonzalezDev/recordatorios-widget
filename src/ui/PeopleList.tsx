import { useState } from 'react';
import type { FormEvent } from 'react';
import { completeStep } from '../domain/onboarding';
import { removePerson, savePerson } from '../domain/people';
import type { AppData, Person } from '../domain/types';

interface Props {
  data: AppData;
  onChange: (change: (d: AppData) => AppData) => void;
}

export function PeopleList({ data, onChange }: Props) {
  const [editing, setEditing] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Person | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const needsUpdate = data.people.length > 0 && !data.onboarding.doneSteps.includes('people');

  function reset() {
    setEditing(null);
    setName('');
    setEmail('');
    setError(null);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = { id: editing ?? undefined, name, email };
    const result = savePerson(data, input);
    if ('error' in result) {
      setError(result.error);
      return;
    }
    onChange(() => result.data);
    reset();
  }

  return (
    <div className="people">
      <strong>Avisar también a otras personas</strong>
      <p className="settings-help">
        Cada una recibe solo lo que marques para ella en cada recordatorio: nombre, fecha y monto.
      </p>

      <p className="settings-help">
        El primer correo puede caerles en <b>Spam</b>: pídeles que lo marquen como <b>No es spam</b> y
        agreguen tu correo a sus contactos.
      </p>

      {data.people.map((person) => (
        <div key={person.id} className="people-row">
          <span className="settings-path"><b>{person.name}</b> · {person.email}</span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              setEditing(person.id);
              setName(person.name);
              setEmail(person.email);
              setError(null);
            }}
          >
            Editar
          </button>
          <button type="button" className="btn btn-sm" onClick={() => setRemoving(person)}>Quitar</button>
        </div>
      ))}

      {removing !== null && (
        <div className="confirm-bar confirm-bar--stacked" role="alert">
          <span>¿Quitar a {removing.name}? Dejará de recibir avisos.</span>
          <div className="confirm-actions">
            <button type="button" className="btn btn-sm" onClick={() => setRemoving(null)}>No</button>
            <button
              type="button"
              className="btn btn-sm btn-danger"
              onClick={() => {
                onChange((d) => removePerson(d, removing.id));
                if (editing === removing.id) reset();
                setRemoving(null);
              }}
            >
              Sí, quitar
            </button>
          </div>
        </div>
      )}

      <form className="people-form" onSubmit={submit} noValidate>
        <input aria-label="Nombre" placeholder="Nombre" value={name} onChange={(e) => setName(e.currentTarget.value)} />
        <input
          aria-label="Correo"
          type="email"
          placeholder="correo@ejemplo.com"
          value={email}
          onChange={(e) => setEmail(e.currentTarget.value)}
        />
        <div className="guide-actions">
          <button type="submit" className="btn">{editing === null ? 'Agregar persona' : 'Guardar'}</button>
          {editing !== null && <button type="button" className="btn" onClick={reset}>Cancelar</button>}
        </div>
        {error !== null && <p className="settings-help" role="alert">{error}</p>}
      </form>

      {needsUpdate && (
        <div className="guide">
          <strong>Actualiza el programa de Google (una vez)</strong>
          <ol>
            <li>Toca <b>Copiar programa</b> y <b>Abrir Google</b>.</li>
            <li>Abre <b>el mismo proyecto</b>, borra todo, pega y pulsa <b>Guardar</b>.</li>
            <li>Elige <b>activar</b> y pulsa <b>Ejecutar</b>: avisa al momento a quien tenga algo por vencer.</li>
          </ol>
          <p>El correo de prueba dirá: <b>Puede avisar a {data.people.length} {data.people.length === 1 ? 'persona' : 'personas'}</b>.</p>
          <div className="guide-actions">
            <button type="button" className="btn btn-primary" onClick={() => onChange((d) => completeStep(d, 'people'))}>
              Ya me llegó así
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
