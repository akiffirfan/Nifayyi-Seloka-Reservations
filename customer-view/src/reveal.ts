/**
 * FE-128: bring a missing or invalid field into view before focusing it, on phones and desktop.
 * Scrolls its whole field (label, input and error message) to the middle of the screen, so the sticky
 * bars never cover it, then moves keyboard focus there without a second jump.
 */
export function revealField(target: HTMLElement | null | undefined) {
  if (!target) return;
  const box = target.closest<HTMLElement>('.field, fieldset') ?? target;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  box.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
  target.focus({ preventScroll: true });
}
