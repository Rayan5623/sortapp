// Il genere è testo libero e spesso ne contiene più di uno ("Fantascienza, Avventura"):
// lo si divide sulla virgola e si confronta senza maiuscole né spazi extra.

export const genreKey = (g) => g.trim().toLowerCase();

export function splitGenres(genre) {
  if (typeof genre !== 'string') return [];
  return genre.split(',').map(g => g.trim()).filter(Boolean);
}

export const hasGenre = (film, key) => splitGenres(film.genre).some(g => genreKey(g) === key);

// Generi presenti in `films`, in ordine alfabetico, con quanti titoli ne fanno parte.
// L'etichetta è la grafia della prima volta in cui il genere compare.
export function listGenres(films) {
  const byKey = new Map();
  for (const film of films) {
    // un titolo con "Horror, horror" conta una volta sola
    const keys = new Set();
    for (const label of splitGenres(film.genre)) {
      const key = genreKey(label);
      if (keys.has(key)) continue;
      keys.add(key);
      const entry = byKey.get(key) ?? { key, label, count: 0 };
      entry.count++;
      byKey.set(key, entry);
    }
  }
  return [...byKey.values()].sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }));
}
