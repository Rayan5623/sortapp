// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react';
import { useState } from 'react';
import { LangProvider } from '../LangContext';
import RandomTab from './RandomTab';
import { IGNORED_KEY } from '../ignored';
import { CHOSEN_KEY } from '../chosen';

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

// "Scelgo questo" e poi ✓ alla domanda "L'hai visto?"
function chooseAndWatch() {
  fireEvent.click(screen.getByText('✅ Scelgo questo'));
  fireEvent.click(screen.getByRole('button', { name: 'Sì, visto' }));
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

describe('RandomTab: Scelgo questo', () => {
  it('chiede "L\'hai visto?" prima di segnare il titolo come visto', () => {
    render(<Harness initial={[FILMS[0]]} />);
    spin();
    fireEvent.click(screen.getByText('✅ Scelgo questo'));

    // non è ancora visto: prima la domanda
    expect(screen.getByTestId('watched').dataset.ids).toBe('');
    expect(screen.getByText('Dune').parentElement.textContent).toBe('🍿 Dune: buona visione!');
    expect(screen.getByText("L'hai visto?")).toBeTruthy();
    // finché non si risponde non si può estrarre un altro titolo
    expect(screen.getByRole('button', { name: '🎲 Scegli per me' }).disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Sì, visto' }));
    expect(screen.getByTestId('watched').dataset.ids).toBe('1');
    // una sola spunta, alla fine: niente "✅" davanti al titolo
    expect(screen.getByText('Dune').parentElement.textContent).toBe('Dune segnato come visto ✅ Annulla');
    expect(localStorage.getItem(CHOSEN_KEY)).toBeNull();
  });

  it('"Annulla" lo rimette da vedere e ripropone la domanda', () => {
    render(<Harness initial={[FILMS[0]]} />);
    spin();
    chooseAndWatch();
    fireEvent.click(screen.getByRole('button', { name: 'Annulla' }));
    expect(screen.getByTestId('watched').dataset.ids).toBe('');
    expect(screen.getByText("L'hai visto?")).toBeTruthy();
  });

  it('✗ lascia il titolo da vedere e torna all\'inizio', () => {
    render(<Harness initial={[FILMS[0]]} />);
    spin();
    fireEvent.click(screen.getByText('✅ Scelgo questo'));
    fireEvent.click(screen.getByRole('button', { name: 'No, non ancora' }));
    expect(screen.getByTestId('watched').dataset.ids).toBe('');
    expect(screen.queryByText("L'hai visto?")).toBeNull();
    expect(screen.getByText('Premi il pulsante per scegliere!')).toBeTruthy();
    expect(localStorage.getItem(CHOSEN_KEY)).toBeNull();
    // può uscire di nuovo
    spin();
    expect(picked().id).toBe(1);
  });

  it('la domanda resta dopo aver chiuso e riaperto l\'app', () => {
    render(<Harness initial={[FILMS[0]]} />);
    spin();
    fireEvent.click(screen.getByText('✅ Scelgo questo'));
    cleanup();
    render(<Harness initial={[FILMS[0]]} />);
    expect(screen.getByText("L'hai visto?")).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Sì, visto' }));
    expect(screen.getByTestId('watched').dataset.ids).toBe('1');
  });

  it('niente domanda se il titolo scelto è stato eliminato o segnato come visto dalla lista', () => {
    localStorage.setItem(CHOSEN_KEY, '1');
    render(<Harness initial={[{ ...FILMS[0], watched: true }, FILMS[1]]} />);
    expect(screen.queryByText("L'hai visto?")).toBeNull();
    expect(screen.getByRole('button', { name: '🎲 Scegli per me' }).disabled).toBe(false);
    cleanup();
    render(<Harness initial={[FILMS[1]]} />);
    expect(screen.queryByText("L'hai visto?")).toBeNull();
  });

  it('il titolo visto non viene più estratto', () => {
    render(<Harness />);
    spin();
    const first = picked();
    chooseAndWatch();
    for (let i = 0; i < 5; i++) {
      spin();
      expect(picked().id).not.toBe(first.id);
    }
  });
});

const GENRE_FILMS = [
  { id: 1, title: 'Scream', genre: 'Horror, Thriller', type: 'film', watched: false },
  { id: 2, title: 'Hereditary', genre: 'horror', type: 'film', watched: false },
  { id: 3, title: 'Stranger Things', genre: 'Horror, Fantascienza', type: 'serie', watched: false },
  { id: 4, title: 'Paddington', genre: 'Commedia', type: 'film', watched: false },
  { id: 5, title: 'Senza genere', genre: '', type: 'film', watched: false },
];

const genreSelect = () => screen.getByRole('combobox', { name: 'Genere' });
const typeSelect = () => screen.getByRole('combobox', { name: 'Tipo' });
const options = () => [...genreSelect().options].map(o => o.textContent);
const pickedFrom = (films) => films.find(f => screen.queryByText(new RegExp(`${f.title}$`)));

describe('RandomTab: filtro per genere', () => {
  it('elenca i generi dei titoli da vedere con il conteggio', () => {
    render(<Harness initial={GENRE_FILMS} />);
    expect(options()).toEqual([
      '🎭 Tutti i generi', 'Commedia (1)', 'Fantascienza (1)', 'Horror (3)', 'Thriller (1)',
    ]);
  });

  it('pesca solo titoli del genere scelto', () => {
    render(<Harness initial={GENRE_FILMS} />);
    fireEvent.change(genreSelect(), { target: { value: 'horror' } });
    for (let i = 0; i < 10; i++) {
      spin();
      expect([1, 2, 3]).toContain(pickedFrom(GENRE_FILMS).id);
    }
  });

  it('si combina con il filtro film/serie, anche nei conteggi', () => {
    render(<Harness initial={GENRE_FILMS} />);
    fireEvent.change(typeSelect(), { target: { value: 'serie' } });
    expect(options()).toEqual(['🎭 Tutti i generi', 'Fantascienza (1)', 'Horror (1)']);
    fireEvent.change(genreSelect(), { target: { value: 'horror' } });
    spin();
    expect(pickedFrom(GENRE_FILMS).id).toBe(3);
  });

  it('torna a "tutti i generi" quando il genere scelto si svuota', () => {
    render(<Harness initial={GENRE_FILMS} />);
    fireEvent.change(genreSelect(), { target: { value: 'commedia' } });
    spin();
    expect(pickedFrom(GENRE_FILMS).id).toBe(4);
    chooseAndWatch();
    expect(genreSelect().value).toBe('');
    expect(options()).not.toContain('Commedia (1)');
    // si pesca di nuovo tra tutti i generi, non da un genere ormai vuoto
    expect(screen.getByRole('button', { name: '🎲 Scegli per me' }).disabled).toBe(false);
    spin();
    expect([1, 2, 3, 5]).toContain(pickedFrom(GENRE_FILMS).id);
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
    fireEvent.click(screen.getByRole('button', { name: 'reimposta' }));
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

describe('RandomTab: estrazione', () => {
  const renderTab = (films) => (
    <LangProvider><RandomTab films={films} toggle={() => {}} /></LangProvider>
  );

  it('se un titolo diventa visto durante l\'animazione, non viene estratto', () => {
    // Math.random() = 0 → sempre il primo titolo disponibile
    const random = vi.spyOn(Math, 'random').mockReturnValue(0);
    const { rerender } = render(renderTab(FILMS));
    fireEvent.click(screen.getByText('🎲 Scegli per me'));
    act(() => { vi.advanceTimersByTime(400); });
    // es. Dune segnato come visto da un'altra scheda mentre i titoli scorrono
    rerender(renderTab(FILMS.map(f => (f.id === 1 ? { ...f, watched: true } : f))));
    act(() => { vi.advanceTimersByTime(2000); });
    expect(picked()?.title).toBe('Dark');
    random.mockRestore();
  });

  it('"reimposta", "Annulla" e "Riprova" sono pulsanti veri, usabili da tastiera', () => {
    const films = [...FILMS, { id: 3, title: 'Alien', genre: '', type: 'film', watched: false }];
    const { rerender } = render(renderTab(films));
    spin();
    expect(screen.getByRole('button', { name: 'Riprova' }).tagName).toBe('BUTTON');
    fireEvent.click(screen.getByRole('button', { name: '👎 Ignora stasera' }));
    expect(screen.getByRole('button', { name: 'reimposta' }).tagName).toBe('BUTTON');
    rerender(renderTab(films));
    spin();
    chooseAndWatch();
    expect(screen.getByRole('button', { name: 'Annulla' }).tagName).toBe('BUTTON');
  });
});
