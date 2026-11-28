// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react';
import { useState } from 'react';
import { LangProvider } from '../LangContext';
import RandomTab from './RandomTab';
import { IGNORED_KEY } from '../ignored';

const FILMS = [
  { id: 1, title: 'Dune', genre: 'Fantascienza', type: 'film', watched: false },
  { id: 2, title: 'Dark', genre: 'Thriller', type: 'serie', watched: false },
];

// RandomTab con una lista vera: toggle cambia davvero `watched`
function Harness({ initial = FILMS }) {
  const [films, setFilms] = useState(initial);
  const toggle = (id) => setFilms(prev => prev.map(f => (f.id === id ? { ...f, watched: !f.watched } : f)));
  return (
    <LangProvider>
      <RandomTab films={films} toggle={toggle} />
      {/* id dei visti in un attributo, non come testo: non deve confondere picked() */}
      <div data-testid="watched" data-ids={films.filter(f => f.watched).map(f => f.id).join(',')} />
    </LangProvider>
  );
}

// avvia l'estrazione e fa finire l'animazione
function spin() {
  fireEvent.click(screen.getByText('🎲 Scegli per me'));
  act(() => { vi.advanceTimersByTime(2000); });
}

const picked = () => FILMS.find(f => screen.queryByText(new RegExp(`${f.title}$`)));

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('RandomTab: Visto!', () => {
  it('segna il titolo estratto come visto e permette di annullare', () => {
    render(<Harness initial={[FILMS[0]]} />);
    spin();
    fireEvent.click(screen.getByText('✅ Visto!'));

    expect(screen.getByTestId('watched').dataset.ids).toBe('1');
    expect(screen.getByText(/segnato come visto/)).toBeTruthy();

    fireEvent.click(screen.getByText('Annulla'));
    expect(screen.getByTestId('watched').dataset.ids).toBe('');
    // il titolo torna come scelta corrente
    expect(screen.getByText('✅ Visto!')).toBeTruthy();
  });

  it('il titolo visto non viene più estratto', () => {
    render(<Harness />);
    spin();
    const first = picked();
    fireEvent.click(screen.getByText('✅ Visto!'));
    for (let i = 0; i < 5; i++) {
      spin();
      expect(picked().id).not.toBe(first.id);
    }
  });
});

describe('RandomTab: pulsanti', () => {
  it('"Ignora stasera" compare una volta sola', () => {
    render(<Harness />);
    spin();
    expect(screen.getAllByText('👎 Ignora stasera')).toHaveLength(1);
    expect(screen.getByText('Riprova')).toBeTruthy();
  });
});

describe('RandomTab: ignorati stasera', () => {
  it('restano salvati dopo aver cambiato scheda', () => {
    const { unmount } = render(<Harness />);
    spin();
    const ignoredFilm = picked();
    fireEvent.click(screen.getByRole('button', { name: '👎 Ignora stasera' }));
    expect(JSON.parse(localStorage.getItem(IGNORED_KEY)).ids).toEqual([ignoredFilm.id]);
    unmount();

    render(<Harness />);
    expect(screen.getByText(/1 titolo ignorato stasera/)).toBeTruthy();
    for (let i = 0; i < 5; i++) {
      spin();
      expect(picked().id).not.toBe(ignoredFilm.id);
    }
  });

  it('"reimposta" svuota gli ignorati salvati', () => {
    render(<Harness />);
    spin();
    fireEvent.click(screen.getByRole('button', { name: '👎 Ignora stasera' }));
    fireEvent.click(screen.getByText('reimposta'));
    expect(localStorage.getItem(IGNORED_KEY)).toBeNull();
    expect(screen.queryByText(/ignorat[oi] stasera/)).toBeNull();
  });

  it('non conta gli ignorati già visti', () => {
    localStorage.setItem(IGNORED_KEY, JSON.stringify({ ids: [1, 2], expires: Date.now() + 3600000 }));
    render(<Harness initial={[FILMS[0], { ...FILMS[1], watched: true }]} />);
    expect(screen.getByText(/1 titolo ignorato stasera/)).toBeTruthy();
  });

  it('con più ignorati usa il plurale', () => {
    localStorage.setItem(IGNORED_KEY, JSON.stringify({ ids: [1, 2], expires: Date.now() + 3600000 }));
    render(<Harness initial={[...FILMS, { id: 3, title: 'Altro', genre: '', type: 'film', watched: false }]} />);
    expect(screen.getByText(/2 titoli ignorati stasera/)).toBeTruthy();
  });
});
