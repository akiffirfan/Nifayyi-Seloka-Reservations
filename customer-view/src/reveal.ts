/**
 * FE-128: bring a missing or invalid field into view before focusing it, on phones and desktop.
 * Scrolls its whole field (label, input and error message) to the middle of the screen, so the sticky
 * bars never cover it, then moves keyboard focus there without a second jump.
 * FE-182: a group taller than most of the screen (the room list on phones) is scrolled to its top instead, so the
 * customer sees its heading and error rather than landing in the middle of the cards.
 */
export function revealField(target: HTMLElement | null | undefined) {
  if (!target) return;
  const box = target.closest<HTMLElement>('.field, fieldset') ?? target;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tall = box.getBoundingClientRect().height > window.innerHeight * 0.6;
  box.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: tall ? 'start' : 'center' });
  target.focus({ preventScroll: true });
}
