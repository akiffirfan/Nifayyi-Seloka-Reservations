/**
 * FE-156: while a pop-up sheet is open, the page behind it must not scroll. Without this, a swipe on a phone
 * scrolled the page under the date calendar, and Chrome on Android then hid its address bar, which made the
 * sheet jump. Setting overflow on <html> stops the page scrolling in Chrome, Android and iPhone Safari (iOS 16+).
 * Returns a function that puts the page back as it was.
 */
export function lockPageScroll() {
  const root = document.documentElement;
  const previous = root.style.overflow;
  root.style.overflow = 'hidden';
  return () => { root.style.overflow = previous; };
}
