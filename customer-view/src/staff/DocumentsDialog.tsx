// FE-276/FE-278: staff check the few details a website booking does not have, then download the kitchen and bar
// PRE ORDER Excel file. Everything else comes from the request itself.
import { useEffect, useRef, useState } from 'react';
import type { StaffPreorder } from './staff-logic.ts';
import { outletName } from './format.ts';
import { defaultPosition } from './documents.ts';
import type { DocumentDetails } from './documents.ts';
import { downloadPreorderSheet } from './preorder-excel.ts';

export function initialDetails(preorder: StaffPreorder, staffName: string): DocumentDetails {
  return {
    preorderNo: preorder.reference,
    venue: preorder.section || `${preorder.roomName ?? 'Main dining area'} @ ${outletName(preorder.outletId)}`,
    preparedBy: staffName, position: defaultPosition,
  };
}

type Props = { preorder: StaffPreorder; details: DocumentDetails; onDetails: (details: DocumentDetails) => void; onClose: () => void };

export default function DocumentsDialog({ preorder, details, onDetails, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { dialog.current?.showModal(); }, []);
  const set = (key: keyof DocumentDetails, value: string) => { onDetails({ ...details, [key]: value }); setStatus(''); };
  const field = (key: keyof DocumentDetails, label: string, help?: string) =>
    <div className="edit-field"><label htmlFor={`doc-${key}`}>{label}</label>
      <input id={`doc-${key}`} value={details[key]} onChange={event => set(key, event.target.value)} autoComplete="off" />
      {help && <p className="edit-help">{help}</p>}</div>;

  async function excel() {
    setBusy(true); setStatus('');
    try { setStatus(`Downloaded ${await downloadPreorderSheet(preorder, details)}`); }
    catch { setStatus('The Excel file could not be made. Try again.'); }
    finally { setBusy(false); }
  }

  return <dialog ref={dialog} className="edit-dialog docs-dialog" aria-labelledby="docs-title" onClose={onClose}>
    <form method="dialog" onSubmit={event => event.preventDefault()}>
      <div className="edit-body">
        <h2 id="docs-title">Kitchen Excel for {preorder.reference}</h2>
        <p className="edit-help">The order, totals and price list come from the request. Check these four, then download.</p>
        {field('preorderNo', 'Pre order no.')}
        {field('venue', 'Venue', 'Tables or area, for example C3-C5')}
        <div className="edit-terms">
          {field('preparedBy', 'Prepared by')}
          {field('position', 'Position')}
        </div>
      </div>
      <div className="edit-foot">
        <p className="docs-status" role="status">{status}</p>
        <div className="dialog-actions">
          <button type="button" className="secondary-button" onClick={() => dialog.current?.close()}>Close</button>
          <button type="button" className="primary-button" onClick={excel} disabled={busy}>{busy ? 'Making file…' : 'Download Excel'}</button>
        </div>
      </div>
    </form>
  </dialog>;
}
