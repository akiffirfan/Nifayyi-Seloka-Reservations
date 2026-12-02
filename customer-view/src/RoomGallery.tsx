import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

/** Full-screen photo viewer (a room's gallery, or one outlet photo, FE-132): arrows, thumbnails, keyboard (← → Esc) and swipe. */
export default function RoomGallery({ title, photos, onClose }: { title: string; photos: { src: string; caption: string }[]; onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const thumbs = useRef<HTMLDivElement>(null);
  const touchX = useRef<number | null>(null);
  const count = photos.length;
  const go = (step: number) => setIndex(current => (current + step + count) % count);

  useEffect(() => {
    dialog.current?.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, []);

  // Keep the current thumbnail visible in the strip.
  useEffect(() => {
    const active = thumbs.current?.children[index] as HTMLElement | undefined;
    active?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [index]);

  const photo = photos[index];
  return <dialog ref={dialog} className="room-gallery" aria-label={`${title} photos`} onClose={onClose}
    onClick={event => { if (event.target === dialog.current) dialog.current?.close(); }}
    onKeyDown={event => { if (event.key === 'ArrowRight') go(1); if (event.key === 'ArrowLeft') go(-1); }}>
    <div className="room-gallery-header">
      <div><strong>{title}</strong><span>{count > 1 ? `${photo.caption} · ${index + 1} / ${count}` : photo.caption}</span></div>
      <button type="button" className="room-gallery-close" onClick={() => dialog.current?.close()} aria-label="Close photos"><X size={22} /></button>
    </div>
    <div className="room-gallery-stage"
      onTouchStart={event => { touchX.current = event.touches[0].clientX; }}
      onTouchEnd={event => { if (touchX.current === null) return; const moved = event.changedTouches[0].clientX - touchX.current; if (Math.abs(moved) > 40) go(moved < 0 ? 1 : -1); touchX.current = null; }}>
      <img key={photo.src} src={photo.src} alt={`${title}: ${photo.caption}`} />
      {count > 1 && <>
        <button type="button" className="room-gallery-nav prev" onClick={() => go(-1)} aria-label="Previous photo"><ChevronLeft size={26} /></button>
        <button type="button" className="room-gallery-nav next" onClick={() => go(1)} aria-label="Next photo"><ChevronRight size={26} /></button>
      </>}
    </div>
    {count > 1 && <div className="room-gallery-thumbs" ref={thumbs}>
      {photos.map((item, position) => <button key={item.src} type="button" className={position === index ? 'active' : undefined}
        aria-label={`Photo ${position + 1}: ${item.caption}`} aria-current={position === index ? 'true' : undefined} onClick={() => setIndex(position)}>
        {/* FE-339: 240 px copy for the 72 x 54 preview button (tools/make-dish-thumbnails.py); the big photo above keeps the original */}
        <img src={item.src.replace('/rooms/', '/rooms-240/')} alt="" loading="lazy" decoding="async" />
      </button>)}
    </div>}
  </dialog>;
}
