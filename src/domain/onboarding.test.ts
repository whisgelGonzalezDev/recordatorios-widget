import { describe, expect, it } from 'vitest';
import { emptyData } from './items';
import {
  compareReleases, completeStep, dismissChecklist, markSeen, pendingSlides, restartTour, visibleSteps,
} from './onboarding';

const upgraded = () => {
  const data = emptyData();
  return { ...data, onboarding: { ...data.onboarding, seenRelease: '0.1.0', baseRelease: '0.1.0' } };
};

describe('onboarding', () => {
  it('shows the intro and every step on a new install', () => {
    const o = emptyData().onboarding;
    expect(pendingSlides(o)).toHaveLength(3);
    expect(visibleSteps(o).map((s) => s.id)).toEqual(['create', 'test', 'import', 'category', 'autostart', 'backup', 'email', 'people', 'day']);
  });

  it('shows only what is new to an upgrading user', () => {
    const o = upgraded().onboarding;
    expect(pendingSlides(o)).toHaveLength(7);
    expect(visibleSteps(o).map((s) => s.id)).toEqual(['test', 'category', 'backup', 'email', 'people', 'day']);
  });

  it('shows a 0.2.0 user only the notification help', () => {
    const o = { ...upgraded().onboarding, seenRelease: '0.2.0' };
    expect(pendingSlides(o).map((s) => s.title)).toEqual(['Ayuda con los avisos', 'Ajustes y copias de seguridad', 'Avisos por correo', 'Avisa a otras personas', 'Avisos al momento', 'Mi día']);
  });

  it('shows a 0.2.1 user only the settings slide', () => {
    const o = { ...upgraded().onboarding, seenRelease: '0.2.1' };
    expect(pendingSlides(o).map((s) => s.title)).toEqual(['Ajustes y copias de seguridad', 'Avisos por correo', 'Avisa a otras personas', 'Avisos al momento', 'Mi día']);
  });

  it('shows a 0.3.0 user only the email slide', () => {
    const o = { ...upgraded().onboarding, seenRelease: '0.3.0' };
    expect(pendingSlides(o).map((s) => s.title)).toEqual(['Avisos por correo', 'Avisa a otras personas', 'Avisos al momento', 'Mi día']);
  });

  it('shows a 0.4.0 user only the people slide', () => {
    const o = { ...upgraded().onboarding, seenRelease: '0.4.0' };
    expect(pendingSlides(o).map((s) => s.title)).toEqual(['Avisa a otras personas', 'Avisos al momento', 'Mi día']);
  });

  it('shows a 0.5.0 user only the latest slide', () => {
    const o = { ...upgraded().onboarding, seenRelease: '0.5.0' };
    expect(pendingSlides(o).map((s) => s.title)).toEqual(['Avisos al momento', 'Mi día']);
  });

  it('remembers the release once seen', () => {
    const next = markSeen(upgraded());
    expect(next.onboarding.seenRelease).toBe('0.6.0');
    expect(pendingSlides(next.onboarding)).toEqual([]);
    expect(markSeen(next)).toBe(next);
  });

  it('completes steps once and can be dismissed', () => {
    const next = completeStep(emptyData(), 'test');
    expect(next.onboarding.doneSteps).toEqual(['test']);
    expect(completeStep(next, 'test')).toBe(next);
    expect(visibleSteps(next.onboarding).find((s) => s.id === 'test')?.done).toBe(true);
    expect(dismissChecklist(next).onboarding.checklistDismissed).toBe(true);
  });

  it('restarts the tour without touching items', () => {
    const seen = dismissChecklist(completeStep(markSeen(upgraded()), 'test'));
    const next = restartTour(seen);
    expect(next.items).toBe(seen.items);
    expect(pendingSlides(next.onboarding)).toHaveLength(3);
    expect(visibleSteps(next.onboarding)).toHaveLength(9);
    expect(next.onboarding.checklistDismissed).toBe(false);
  });

  it('compares releases numerically', () => {
    expect(compareReleases('0.10.0', '0.9.0')).toBeGreaterThan(0);
    expect(compareReleases('0.2.0', '0.2.0')).toBe(0);
  });
});

describe('dismissed checklist after an update', () => {
  it('comes back with only the new steps', () => {
    const next = markSeen(dismissChecklist(upgraded()));
    expect(next.onboarding.checklistDismissed).toBe(false);
    expect(next.onboarding.baseRelease).toBe('0.1.0');
    expect(visibleSteps(next.onboarding).map((s) => s.id)).toEqual(['test', 'category', 'backup', 'email', 'people', 'day']);
  });

  it('stays hidden on a new install', () => {
    const next = markSeen(dismissChecklist(emptyData()));
    expect(next.onboarding.checklistDismissed).toBe(true);
  });
});
