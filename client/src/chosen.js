// "Scelgo questo": il titolo scelto resta salvato nel browser finché non si risponde
// a "L'hai visto?". Così la domanda c'è ancora quando si riapre l'app dopo il film.
export const CHOSEN_KEY = 'sortapp.chosen';

// Restituisce l'id del titolo scelto, o null se assente o corrotto.
export function loadChosen() {
  try {
    const id = JSON.parse(localStorage.getItem(CHOSEN_KEY));
    return Number.isInteger(id) ? id : null;
  } catch {
    return null;
  }
}

export function saveChosen(id) {
  try {
    if (id === null) localStorage.removeItem(CHOSEN_KEY);
    else localStorage.setItem(CHOSEN_KEY, JSON.stringify(id));
  } catch (err) {
    console.warn('Impossibile salvare il titolo scelto:', err);
  }
}
