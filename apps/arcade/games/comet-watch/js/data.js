// Words: one-line teaching hints (each shown once, the first time it
// matters), and the clock.
export const HINTS = {
  first: 'Tap a cloud to sweep it. Each number counts the comets in the eight cells around it.',
  mark: 'Sure a cloud hides a comet? Hold it, or switch to Mark, to mark it.',
  chord: 'Tap a number whose comets are all marked to sweep every cloud left around it.',
  crack: 'A comet cracked your lens! Three cracks and the night clouds over.',
  hint: 'Stuck? Hint lights a cloud you can be sure of, and says why. Every sky can be worked out without a guess.',
  wrong: 'A mark is wrong: Hint will point to it.',
};
export function fmtT(sec) { sec = Math.max(0, Math.floor(sec)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; }
