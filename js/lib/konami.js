const SEQUENCE = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];

/**
 * Returns a key handler; calls onMatch every time the konami code is completed.
 * On a wrong key, progress resets and the key is re-checked as a fresh start.
 */
export function createKonami(onMatch) {
  let pos = 0;
  return (key) => {
    const k = String(key).toLowerCase();
    if (k !== SEQUENCE[pos]) pos = 0;
    if (k === SEQUENCE[pos]) pos++;
    if (pos === SEQUENCE.length) {
      pos = 0;
      onMatch();
    }
  };
}
