import { describe, it, expect } from 'vitest';
import { splitGenres, listGenres, hasGenre } from './genres';

describe('splitGenres', () => {
  it('divide sulla virgola e toglie spazi e voci vuote', () => {
    expect(splitGenres(' Fantascienza,  Avventura ,,')).toEqual(['Fantascienza', 'Avventura']);
  });

  it('genere vuoto o non stringa → []', () => {
    expect(splitGenres('')).toEqual([]);
    expect(splitGenres(null)).toEqual([]);
  });
});

describe('listGenres', () => {
  it('conta i titoli per genere, ignora maiuscole/spazi, ordina alfabeticamente', () => {
    const films = [
      { genre: 'Horror, Thriller' },
      { genre: 'horror ' },
      { genre: 'Avventura' },
      { genre: '' },
      { genre: 'Thriller, thriller' }, // stesso genere due volte: conta una
    ];
    expect(listGenres(films)).toEqual([
      { key: 'avventura', label: 'Avventura', count: 1 },
      { key: 'horror', label: 'Horror', count: 2 },
      { key: 'thriller', label: 'Thriller', count: 2 },
    ]);
  });

  it('nessun titolo → []', () => {
    expect(listGenres([])).toEqual([]);
  });
});

describe('hasGenre', () => {
  it('riconosce il genere tra quelli separati da virgola', () => {
    expect(hasGenre({ genre: 'Fantascienza, Avventura' }, 'avventura')).toBe(true);
    expect(hasGenre({ genre: 'Fantascienza, Avventura' }, 'horror')).toBe(false);
    expect(hasGenre({ genre: '' }, 'horror')).toBe(false);
  });
});
