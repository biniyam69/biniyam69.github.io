// Open/close for the <dialog> overlays (map, search). Native <dialog> brings the focus trap
// and Esc; this adds backdrop click, scroll lock and focus restore.

export function createOverlay(dialog, { fallback = null, onOpen, onClose } = {}) {
  let opener = null;
  let skipRestore = false;

  const restoreFocus = () => {
    const target = opener;
    opener = null;
    if (skipRestore) { skipRestore = false; return; } // navigating away: the new world owns focus
    if (target && target.isConnected) {
      target.focus({ preventScroll: true });
      if (document.activeElement === target) return;
    }
    if (fallback) fallback.focus({ preventScroll: true });
  };

  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('has-overlay');
    if (onClose) onClose();
    restoreFocus();
  });

  dialog.addEventListener('click', (e) => {
    if (e.target === dialog || e.target.matches('.overlay-inner') || e.target.closest('[data-close]')) dialog.close();
  });

  return {
    open(from = document.activeElement) {
      if (dialog.open) return;
      opener = from instanceof HTMLElement && from !== document.body ? from : null;
      dialog.showModal();
      document.documentElement.classList.add('has-overlay');
      if (onOpen) onOpen();
    },
    // close({ restore: false }) when closing *because* we are navigating
    close({ restore = true } = {}) {
      if (!dialog.open) return;
      skipRestore = !restore;
      dialog.close();
    },
    isOpen: () => dialog.open,
  };
}
