// Tables: the panel list, settings for hints, and the words the game says.
import { STRETCHES } from './scroll.js';

export const PANELS = [];
STRETCHES.forEach((st, s) => st.panels.forEach((name, p) => PANELS.push({ id: `${st.id}${p}`, s, p, name, H: st.rows.length })));
export const panelById = (id) => PANELS.find((x) => x.id === id) || null;
export const pid = (s, p) => `${STRETCHES[s].id}${p}`;

// one-line hints, each shown once
export const HINTS = {
  first: 'The numbers are the blocks of ink in each row and column, in order. Tap or drag to ink squares.',
  mark: 'Switch to ✕ to mark squares you know stay empty. A line that matches its clue crosses its own blanks.',
  carry: 'Ink from the panel next door runs over: the shared edge is already done for you.',
  given: 'A few squares start inked or crossed: this picture needs them to have one answer.',
  hint: 'Stuck? Hint lights a line you can work out and says why. A hinted panel gets no seal.',
  seal: 'Ink a panel with no hints and it gets a red seal on the scroll.',
};
export const WORDS = ['Inked!', 'Washed!', 'Splendid!', 'Lovely!', 'Brushed!'];
export const fmtT = (sec) => { sec = Math.max(0, Math.floor(sec)); const m = Math.floor(sec / 60), s = sec % 60; return `${m}:${s < 10 ? '0' : ''}${s}`; };
