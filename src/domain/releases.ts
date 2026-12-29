export type StepId = 'create' | 'test' | 'import' | 'category' | 'autostart' | 'backup' | 'email' | 'people' | 'day';

export interface Slide {
  icon: 'bell' | 'tray' | 'import' | 'sparkles' | 'shield' | 'mail' | 'users' | 'clock';
  title: string;
  body: string;
}

export interface Step {
  id: StepId;
  title: string;
  hint: string;
}

export interface Release {
  version: string;
  slides: Slide[];
  steps: Step[];
}

export const INTRO_SLIDES: Slide[] = [
  {
    icon: 'bell',
    title: 'Que nada se te venza',
    body: 'Te aviso antes de cada pago o suscripción y sigo insistiendo cada día hasta que lo marques como pagado.',
  },
  {
    icon: 'tray',
    title: 'Siempre junto al reloj',
    body: 'Arranco con Windows y cerrar la ventana solo me oculta. El icono cambia a rojo cuando algo vence hoy o ya venció.',
  },
  {
    icon: 'import',
    title: 'Carga todo de una vez',
    body: 'Descarga la plantilla, pega tus pagos en Excel e impórtalos. Verás los errores antes de guardar nada.',
  },
];

// Every visible feature adds its release here; users only see entries newer than what they have seen.
export const RELEASES: Release[] = [
  {
    version: '0.1.0',
    slides: [],
    steps: [
      { id: 'create', title: 'Crea tu primer recordatorio', hint: 'Un pago, una suscripción o lo que sea' },
      { id: 'import', title: 'Carga varios desde Excel', hint: 'Con la plantilla' },
      { id: 'autostart', title: 'Revisa el arranque con Windows', hint: 'Para que los avisos no fallen' },
    ],
  },
  {
    version: '0.2.0',
    slides: [
      {
        icon: 'sparkles',
        title: 'Novedades',
        body: 'Categorías con color e icono, una pantalla ordenada por urgencia y el total de lo que viene en 7 días.',
      },
    ],
    steps: [
      { id: 'test', title: 'Prueba un aviso', hint: 'Comprueba que las notificaciones llegan' },
      { id: 'category', title: 'Personaliza una categoría', hint: 'Cambia su color o crea otra' },
    ],
  },
  {
    version: '0.2.1',
    slides: [
      {
        icon: 'bell',
        title: 'Ayuda con los avisos',
        body: 'Si Windows tiene los avisos apagados te lo digo y te llevo al lugar donde se activan.',
      },
    ],
    steps: [],
  },
  {
    version: '0.3.0',
    slides: [
      {
        icon: 'shield',
        title: 'Ajustes y copias de seguridad',
        body: 'Elige la hora del aviso y el tema, y protege tus datos con una copia automática.',
      },
    ],
    steps: [
      { id: 'backup', title: 'Protege tus datos', hint: 'Elige una carpeta para la copia automática' },
    ],
  },
  {
    version: '0.4.0',
    slides: [
      {
        icon: 'mail',
        title: 'Avisos por correo',
        body: 'Recibe en tu Gmail lo que está por vencer, aunque la PC esté apagada. Se activa en Ajustes.',
      },
    ],
    steps: [
      { id: 'email', title: 'Recibe avisos por correo', hint: 'Para enterarte fuera de la PC' },
    ],
  },
  {
    version: '0.5.0',
    slides: [
      {
        icon: 'users',
        title: 'Avisa a otras personas',
        body: 'Marca en cada recordatorio a quién más avisar: recibe por correo solo lo suyo.',
      },
    ],
    steps: [
      { id: 'people', title: 'Avisa a otras personas', hint: 'Agrégalas en Ajustes, Correo' },
    ],
  },
  {
    version: '0.5.1',
    slides: [
      {
        icon: 'mail',
        title: 'Avisos al momento',
        body: 'Activar el programa ya avisa a quien marcaste. Si usas el correo, pega el programa nuevo desde Ajustes.',
      },
    ],
    steps: [],
  },
  {
    version: '0.6.0',
    slides: [
      {
        icon: 'clock',
        title: 'Mi día',
        body: 'Al empezar tu jornada anota las tareas, mide cuánto toman y al final mira cómo te fue. Los horarios se cambian en Ajustes.',
      },
    ],
    steps: [{ id: 'day', title: 'Planifica tu primer día', hint: 'Anota una tarea en Mi día' }],
  },
];

export const APP_RELEASE = RELEASES[RELEASES.length - 1].version;
