import { useEffect } from 'react';

/**
 * FE-137: after a small change that is easy to reverse (a dish taken out of the basket), say what happened and
 * offer Undo for a few seconds, instead of asking "are you sure?" before every tap.
 */
export default function UndoToast({ message, onUndo, onDone, seconds = 6 }: { message: string; onUndo: () => void; onDone: () => void; seconds?: number }) {
  useEffect(() => { const timer = window.setTimeout(onDone, seconds * 1000); return () => window.clearTimeout(timer); }, [message, onDone, seconds]);
  return <div className="undo-toast" role="status">
    <span>{message}</span>
    <button type="button" onClick={() => { onUndo(); onDone(); }}>Undo</button>
  </div>;
}
