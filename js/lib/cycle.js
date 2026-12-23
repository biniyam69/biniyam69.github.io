/** Next index in a list of `len` items, wrapping back to 0. */
export function nextIndex(i, len) {
  return (i + 1) % len;
}
