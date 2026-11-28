import { describe, it, expect } from 'vitest';
import { translations } from './i18n';

const { it: IT, en: EN } = translations;

describe('testi con un numero: singolare e plurale', () => {
  it('italiano', () => {
    expect(IT.list.titles(1)).toBe('1 titolo');
    expect(IT.list.titles(0)).toBe('0 titoli');
    expect(IT.list.titles(3)).toBe('3 titoli');
    expect(IT.random.ignored(1)).toBe('1 titolo ignorato stasera —');
    expect(IT.random.ignored(2)).toBe('2 titoli ignorati stasera —');
    expect(IT.import.found(1)).toBe('1 titolo trovato — deseleziona quelli da escludere:');
    expect(IT.import.importBtn(1)).toBe('➕ Aggiungi 1 titolo alla lista');
    expect(IT.import.importBtn(4)).toBe('➕ Aggiungi 4 titoli alla lista');
    expect(IT.import.csvImported(1)).toBe('1 titolo importato!');
    expect(IT.import.csvImported(5)).toBe('5 titoli importati!');
  });

  it('inglese', () => {
    expect(EN.list.titles(1)).toBe('1 title');
    expect(EN.list.titles(2)).toBe('2 titles');
    expect(EN.random.ignored(1)).toBe('1 title ignored tonight —');
    expect(EN.import.found(3)).toBe('3 titles found — deselect those to exclude:');
    expect(EN.import.importBtn(1)).toBe('➕ Add 1 title to list');
    expect(EN.import.csvImported(1)).toBe('1 title imported!');
  });

  it('le due lingue hanno le stesse chiavi', () => {
    const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) =>
      v && typeof v === 'object' && !Array.isArray(v) ? keys(v, `${p}${k}.`) : [`${p}${k}`]);
    expect(keys(EN).sort()).toEqual(keys(IT).sort());
  });
});
