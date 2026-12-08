// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { CHOSEN_KEY, loadChosen, saveChosen } from './chosen';

describe('titolo scelto', () => {
  beforeEach(() => localStorage.clear());

  it('salva, rilegge e cancella l\'id', () => {
    expect(loadChosen()).toBeNull();
    saveChosen(3);
    expect(loadChosen()).toBe(3);
    saveChosen(null);
    expect(localStorage.getItem(CHOSEN_KEY)).toBeNull();
    expect(loadChosen()).toBeNull();
  });

  it('restituisce null per dati corrotti o non interi', () => {
    for (const bad of ['{', '"3"', '1.5', 'null', '[1]']) {
      localStorage.setItem(CHOSEN_KEY, bad);
      expect(loadChosen()).toBeNull();
    }
  });
});
