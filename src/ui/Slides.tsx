import { useState } from 'react';
import { BellRing, FileSpreadsheet, Mail, Users, Clock, PanelBottom, ShieldCheck, Sparkles } from 'lucide-react';
import type { Slide } from '../domain/releases';

const SLIDE_ICONS = { bell: BellRing, tray: PanelBottom, import: FileSpreadsheet, sparkles: Sparkles, shield: ShieldCheck, mail: Mail, users: Users, clock: Clock };

export function Slides({ slides, onDone }: { slides: Slide[]; onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const slide = slides[Math.min(index, slides.length - 1)];
  const Icon = SLIDE_ICONS[slide.icon];
  const last = index >= slides.length - 1;

  return (
    <div className="slides">
      <div className="slide" key={index}>
        <span className="slide-icon"><Icon size={44} aria-hidden /></span>
        <h2>{slide.title}</h2>
        <p>{slide.body}</p>
      </div>
      {slides.length > 1 && (
        <div className="dots" aria-label={`Paso ${index + 1} de ${slides.length}`}>
          {slides.map((s, i) => <span key={s.title} className={i === index ? 'dot-on' : ''} />)}
        </div>
      )}
      <button type="button" className="btn btn-primary btn-wide" onClick={last ? onDone : () => setIndex(index + 1)}>
        {last ? 'Empezar' : 'Siguiente'}
      </button>
      {!last && (
        <button type="button" className="btn btn-ghost btn-wide" onClick={onDone}>Saltar</button>
      )}
    </div>
  );
}
