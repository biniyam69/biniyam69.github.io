const SEQUENCE = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];

/**
 * Returns a key handler; calls onMatch every time the konami code is completed.
 * Keeps the last N keys and matches against the whole sequence, so extra or
 * wrong keys before a correct run never block it (e.g. up-up-up-down-...).
 */
export function createKonami(onMatch) {
  let recent = [];
  return (key) => {
    recent.push(String(key).toLowerCase());
    if (recent.length > SEQUENCE.length) recent.shift();
    if (recent.length === SEQUENCE.length && recent.every((k, i) => k === SEQUENCE[i])) {
      recent = [];
      onMatch();
    }
  };
}
