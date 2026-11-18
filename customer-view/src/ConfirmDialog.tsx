import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { lockPageScroll } from './scroll-lock';

/**
 * FE-140 (Odaring cart pattern): a sheet that slides up on phones (a centred card on desktop) with an icon in a
 * grey circle, one plain question, a full-width action button and Cancel under it. Esc or a tap outside cancels.
 */
export default function ConfirmDialog({ icon, question, confirmLabel, onConfirm, onCancel, danger = false }: {
  icon: ReactNode; question: string; confirmLabel: string; onConfirm: () => void; onCancel: () => void;
  danger?: boolean; // FE-208: red confirm button when the action removes or loses something
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); return lockPageScroll(); }, []); // FE-156: page behind stays still
  return <dialog ref={dialog} className="confirm-sheet" aria-labelledby="confirm-question"
    onCancel={event => { event.preventDefault(); onCancel(); }}
    onClick={event => { if (event.target === dialog.current) onCancel(); }}>
    <span className="confirm-icon" aria-hidden="true">{icon}</span>
    <p id="confirm-question">{question}</p>
    <button type="button" className={`confirm-go${danger ? ' is-danger' : ''}`} onClick={onConfirm}>{confirmLabel}</button>
    <button type="button" className="confirm-cancel" onClick={onCancel}>Cancel</button>
  </dialog>;
}
