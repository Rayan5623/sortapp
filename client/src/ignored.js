// "Ignora stasera": gli id ignorati restano salvati nel browser fino alle 6 del mattino
// successivo, così sopravvivono al cambio di scheda e al ricaricamento della pagina.
export const IGNORED_KEY = 'sortapp.ignored';
const MORNING_HOUR = 6;

// Le 6:00 (ora locale) successive a `now`: dopo mezzanotte è ancora "stasera".
export function nextMorning(now = new Date()) {
  const d = new Date(now);
  d.setHours(MORNING_HOUR, 0, 0, 0);
  if (d <= now) d.setDate(d.getDate() + 1);
  return d.getTime();
}

// Restituisce gli id ignorati ancora validi; [] se scaduti, assenti o corrotti.
export function loadIgnored(now = Date.now()) {
  try {
    const data = JSON.parse(localStorage.getItem(IGNORED_KEY));
    if (!data || !Array.isArray(data.ids) || typeof data.expires !== 'number') return [];
    if (now >= data.expires) {
      localStorage.removeItem(IGNORED_KEY);
      return [];
    }
    return data.ids.filter(Number.isInteger);
  } catch {
    return [];
  }
}

export function saveIgnored(ids, now = new Date()) {
  try {
    if (ids.length) localStorage.setItem(IGNORED_KEY, JSON.stringify({ ids, expires: nextMorning(now) }));
    else localStorage.removeItem(IGNORED_KEY);
  } catch (err) {
    console.warn('Impossibile salvare i titoli ignorati:', err);
  }
}
