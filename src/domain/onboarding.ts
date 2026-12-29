import { APP_RELEASE, INTRO_SLIDES, RELEASES, type Slide, type Step, type StepId } from './releases';
import type { AppData, Onboarding } from './types';

const STEP_ORDER: StepId[] = ['create', 'test', 'import', 'category', 'autostart', 'backup', 'email', 'people', 'day'];

export function compareReleases(a: string, b: string): number {
  const left = a.split('.').map(Number);
  const right = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

const newerThan = (base: string | null) =>
  RELEASES.filter((r) => base === null || compareReleases(r.version, base) > 0);

export function pendingSlides(o: Onboarding): Slide[] {
  if (o.seenRelease === null) return INTRO_SLIDES;
  return newerThan(o.seenRelease).flatMap((r) => r.slides);
}

export function visibleSteps(o: Onboarding): (Step & { done: boolean })[] {
  return newerThan(o.baseRelease)
    .flatMap((r) => r.steps)
    .sort((a, b) => STEP_ORDER.indexOf(a.id) - STEP_ORDER.indexOf(b.id))
    .map((step) => ({ ...step, done: o.doneSteps.includes(step.id) }));
}

const withOnboarding = (data: AppData, change: Partial<Onboarding>): AppData => ({
  ...data,
  onboarding: { ...data.onboarding, ...change },
});

export function markSeen(data: AppData): AppData {
  const { seenRelease, checklistDismissed } = data.onboarding;
  if (seenRelease === APP_RELEASE) return data;
  // Hiding the checklist covers the steps known then, not the ones a later release adds.
  const bringsSteps = seenRelease !== null && newerThan(seenRelease).some((r) => r.steps.length > 0);
  return withOnboarding(data, {
    seenRelease: APP_RELEASE,
    ...(checklistDismissed && bringsSteps
      ? { checklistDismissed: false, baseRelease: seenRelease }
      : {}),
  });
}

export function completeStep(data: AppData, id: StepId): AppData {
  if (data.onboarding.doneSteps.includes(id)) return data;
  return withOnboarding(data, { doneSteps: [...data.onboarding.doneSteps, id] });
}

export function dismissChecklist(data: AppData): AppData {
  return withOnboarding(data, { checklistDismissed: true });
}

export function restartTour(data: AppData): AppData {
  return withOnboarding(data, {
    seenRelease: null,
    baseRelease: null,
    doneSteps: [],
    checklistDismissed: false,
  });
}
