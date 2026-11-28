import { useState, useEffect, useRef } from 'react';
import { useLang } from '../LangContext';
import { loadIgnored, saveIgnored } from '../ignored';
import { listGenres, hasGenre } from '../genres';

export default function RandomTab({ films, toggle }) {
  const { t } = useLang();
  const [typeFilter, setTypeFilter] = useState('all');
  // chiave del genere scelto ('' = tutti i generi)
  const [genreFilter, setGenreFilter] = useState('');
  const [pick, setPick] = useState(null);
  const [rolling, setRolling] = useState(false);
  // salvati fino alla mattina dopo: non si perdono cambiando scheda o ricaricando
  const [ignored, setIgnored] = useState(loadIgnored);
  // ultimo titolo segnato come visto da qui, per poter annullare
  const [justWatched, setJustWatched] = useState(null);
  const intervalRef = useRef(null);

  // pulizia dell'interval se il componente viene smontato durante il "roll"
  useEffect(() => () => clearInterval(intervalRef.current), []);

  // titoli che possono uscire prima di applicare il genere
  const candidates = films.filter(f => {
    if (f.watched) return false;
    if (ignored.includes(f.id)) return false;
    if (typeFilter !== 'all' && f.type !== typeFilter) return false;
    return true;
  });

  // il menu mostra solo i generi dei titoli che possono davvero uscire; se il genere
  // scelto non ha più titoli (es. l'ultimo è stato visto) si torna a "tutti i generi"
  const genres = listGenres(candidates);
  const activeGenre = genres.some(g => g.key === genreFilter) ? genreFilter : '';

  const pool = activeGenre ? candidates.filter(f => hasGenre(f, activeGenre)) : candidates;

  // contano solo gli ignorati ancora in lista e da vedere
  const ignoredCount = films.filter(f => !f.watched && ignored.includes(f.id)).length;

  const updateIgnored = (ids) => {
    setIgnored(ids);
    saveIgnored(ids);
  };

  const spin = () => {
    if (!pool.length) return;
    clearInterval(intervalRef.current);
    setJustWatched(null);
    setRolling(true);
    let count = 0;
    intervalRef.current = setInterval(() => {
      setPick(pool[Math.floor(Math.random() * pool.length)]);
      if (++count > 20) {
        clearInterval(intervalRef.current);
        setRolling(false);
        setPick(pool[Math.floor(Math.random() * pool.length)]);
      }
    }, 80);
  };

  const ignore = () => {
    if (!pick) return;
    updateIgnored([...ignored, pick.id]);
    setPick(null);
  };

  const reset = () => {
    updateIgnored([]);
    setPick(null);
  };

  const markWatched = () => {
    if (!pick) return;
    toggle(pick.id);
    setJustWatched(pick);
    setPick(null);
  };

  const undoWatched = () => {
    if (!justWatched) return;
    toggle(justWatched.id);
    setPick(justWatched);
    setJustWatched(null);
  };

  return (
    <div style={{ textAlign: 'center', padding: '16px 0' }}>

      {/* Filtri tipo e genere, affiancati */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <select value={typeFilter} aria-label={t.random.typeLabel}
          onChange={e => { setTypeFilter(e.target.value); setPick(null); }}
          style={{ flex: 1, minWidth: 0 }}>
          <option value="all">{t.random.allTypes}</option>
          <option value="film">{t.random.onlyFilms}</option>
          <option value="serie">{t.random.onlySeries}</option>
        </select>
        <select value={activeGenre} aria-label={t.random.genreLabel}
          onChange={e => { setGenreFilter(e.target.value); setPick(null); }}
          style={{ flex: 1, minWidth: 0 }}>
          <option value="">{t.random.allGenres}</option>
          {genres.map(g => (
            <option key={g.key} value={g.key}>{g.label} ({g.count})</option>
          ))}
        </select>
      </div>

      {ignoredCount > 0 && (
        <div style={{ marginBottom: 16, fontSize: 13, color: 'var(--muted)' }}>
          {t.random.ignored(ignoredCount)}{' '}
          <span onClick={reset} style={{ color: 'var(--accent)', cursor: 'pointer' }}>
            {t.random.reset}
          </span>
        </div>
      )}

      <div style={{
        minHeight: 160, display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        background: 'var(--surface)', borderRadius: 16,
        padding: 32, marginBottom: 24,
        border: pick && !rolling ? '1px solid var(--accent)' : '1px solid var(--border)',
        transition: 'border-color 0.3s'
      }}>
        {pick ? (
          <>
            <div style={{
              fontSize: 28, fontWeight: 700,
              opacity: rolling ? 0.3 : 1, transition: 'opacity 0.08s',
              background: rolling ? 'none' : 'linear-gradient(90deg, #7c6af7, #f76ab4)',
              WebkitBackgroundClip: rolling ? 'unset' : 'text',
              WebkitTextFillColor: rolling ? 'var(--text)' : 'transparent'
            }}>
              {pick.type === 'serie' ? '📺' : '🎬'} {pick.title}
            </div>
            {pick.genre && (
              <div style={{ color: 'var(--muted)', marginTop: 8, fontSize: 13 }}>{pick.genre}</div>
            )}
          </>
        ) : justWatched ? (
          <p style={{ color: 'var(--muted)' }}>
            ✅ <strong style={{ color: 'var(--text)' }}>{justWatched.title}</strong> {t.random.markedWatched}{' '}
            <span role="button" tabIndex={0} onClick={undoWatched}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') undoWatched(); }}
              style={{ color: 'var(--accent)', cursor: 'pointer' }}>
              {t.random.undo}
            </span>
          </p>
        ) : (
          <p style={{ color: 'var(--muted)' }}>
            {pool.length === 0 && ignoredCount > 0 ? t.random.ignoredAll : t.random.press}
          </p>
        )}
      </div>

      {/* su telefono: "Scegli per me" a tutta larghezza, sotto Visto e Ignora affiancati (vedi index.css) */}
      <div className="pick-actions">
        <button onClick={spin} disabled={!pool.length || rolling} className="spin"
          style={{ background: 'linear-gradient(90deg, #7c6af7, #f76ab4)' }}>
          {t.random.spin}
        </button>

        {pick && !rolling && (
          <>
            <button onClick={markWatched}
              style={{ background: 'var(--success)', color: '#0f0f13' }}>
              {t.random.watched}
            </button>
            <button onClick={ignore} className="ghost">
              {t.random.ignore}
            </button>
          </>
        )}
      </div>

      {!pool.length && ignoredCount === 0 && !justWatched && (
        <p style={{ color: 'var(--muted)', marginTop: 12, fontSize: 13 }}>
          {t.random.empty}
        </p>
      )}

      {pool.length === 0 && ignoredCount > 0 && (
        <button onClick={reset} className="ghost" style={{ marginTop: 16 }}>
          {t.random.resetAll}
        </button>
      )}

      {pick && !rolling && pool.length > 1 && (
        <p style={{ color: 'var(--muted)', marginTop: 16, fontSize: 13 }}>
          {t.random.notConvinced}{' '}
          <span onClick={spin} style={{ color: 'var(--accent)', cursor: 'pointer' }}>
            {t.random.retry}
          </span>
        </p>
      )}

    </div>
  );
}