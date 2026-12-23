// Warp transition: a full-screen overlay in the target world's colors.
// cover() resolves when the screen is fully covered, reveal() when it has cleared.
// Under reduced motion both resolve immediately and nothing is shown.

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function createTransition(el, { reduced }) {
  let anim = null;

  async function run(keyframes, options) {
    if (anim) anim.cancel();
    anim = el.animate(keyframes, { ...options, fill: 'forwards' });
    // race a timer too: background tabs can stall animation promises
    await Promise.race([anim.finished.catch(() => {}), wait(options.duration + 200)]);
  }

  return {
    async cover(theme) {
      if (reduced()) return;
      el.style.setProperty('--warp-bg', theme.bg);
      el.style.setProperty('--warp-accent', theme.accent);
      el.classList.remove('on');
      void el.offsetWidth; // restart the streak animation on ::before
      el.classList.add('on');
      await run(
        [{ clipPath: 'circle(0% at 50% 50%)', opacity: 1 }, { clipPath: 'circle(80% at 50% 50%)', opacity: 1 }],
        { duration: 380, easing: 'cubic-bezier(.7, 0, .3, 1)' },
      );
    },
    async reveal() {
      if (!el.classList.contains('on')) return;
      await run([{ opacity: 1 }, { opacity: 0 }], { duration: 320, easing: 'ease-out' });
      el.classList.remove('on');
      if (anim) { anim.cancel(); anim = null; }
    },
  };
}
