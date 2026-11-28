// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { nextMorning, loadIgnored, saveIgnored, IGNORED_KEY } from './ignored';

const at = (s) => new Date(s); // ora locale

describe('nextMorning', () => {
  it('di sera scade alle 6 del giorno dopo', () => {
    expect(nextMorning(at('2026-11-28T21:30:00'))).toBe(at('2026-11-29T06:00:00').getTime());
  });

  it('dopo mezzanotte è ancora "stasera": scade alle 6 dello stesso giorno', () => {
    expect(nextMorning(at('2026-11-29T01:15:00'))).toBe(at('2026-11-29T06:00:00').getTime());
  });

  it('alle 6 in punto passa al giorno dopo', () => {
    expect(nextMorning(at('2026-11-29T06:00:00'))).toBe(at('2026-11-30T06:00:00').getTime());
  });
});

describe('loadIgnored / saveIgnored', () => {
  beforeEach(() => localStorage.clear());

  it('restituisce gli id salvati prima della scadenza', () => {
    saveIgnored([3, 7], at('2026-11-28T21:00:00'));
    expect(loadIgnored(at('2026-11-29T02:00:00').getTime())).toEqual([3, 7]);
  });

  it('dopo la scadenza restituisce [] e pulisce', () => {
    saveIgnored([3], at('2026-11-28T21:00:00'));
    expect(loadIgnored(at('2026-11-29T06:00:00').getTime())).toEqual([]);
    expect(localStorage.getItem(IGNORED_KEY)).toBeNull();
  });

  it('lista vuota: rimuove la chiave', () => {
    saveIgnored([3]);
    saveIgnored([]);
    expect(localStorage.getItem(IGNORED_KEY)).toBeNull();
  });

  it('dati assenti o corrotti → []', () => {
    expect(loadIgnored()).toEqual([]);
    localStorage.setItem(IGNORED_KEY, '{non json');
    expect(loadIgnored()).toEqual([]);
    localStorage.setItem(IGNORED_KEY, JSON.stringify({ ids: 'x', expires: 1 }));
    expect(loadIgnored()).toEqual([]);
    localStorage.setItem(IGNORED_KEY, JSON.stringify({ ids: [1, 'a', 2.5, 4], expires: Date.now() + 60000 }));
    expect(loadIgnored()).toEqual([1, 4]);
  });
});
