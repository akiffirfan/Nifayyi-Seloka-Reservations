import { useEffect, useRef } from 'react';

/**
 * FE-137: a second check before a change that loses something the customer chose (for example switching
 * restaurant clears the preorder). The safe choice is first and gets focus, so a stray Enter or tap keeps things
 * as they are. Each button says what it does; Esc or a tap outside means "keep".
 */
export default function ConfirmDialog({ title, message, confirmLabel, cancelLabel, onConfirm, onCancel }: {
  title: string; message: string; confirmLabel: string; cancelLabel: string; onConfirm: () => void; onCancel: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return <dialog ref={dialog} className="confirm-dialog" aria-labelledby="confirm-title" aria-describedby="confirm-message"
    onCancel={event => { event.preventDefault(); onCancel(); }}
    onClick={event => { if (event.target === dialog.current) onCancel(); }}>
    <h2 id="confirm-title">{title}</h2>
    <p id="confirm-message">{message}</p>
    <div className="confirm-actions">
      <button type="button" className="confirm-keep" onClick={onCancel} autoFocus>{cancelLabel}</button>
      <button type="button" className="confirm-go" onClick={onConfirm}>{confirmLabel}</button>
    </div>
  </dialog>;
}
