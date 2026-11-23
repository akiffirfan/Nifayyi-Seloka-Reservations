// FE-228, FE-230, FE-232: the edit dialog. The rules and sums are in edit-request.ts.
import { useEffect, useRef, useState } from 'react';
import type { FormEvent, InputHTMLAttributes, RefObject } from 'react';
import { money } from '../menu.ts';
import { findRoom } from '../rooms.ts';
import { minSpendStatus } from './staff-logic.ts';
import type { StaffPreorder } from './staff-logic.ts';
import { canAddEquipment, canAdjustTerms, draftOf, editErrors, equipmentOptions, maxNotesLength, previewEdit } from './edit-request.ts';
import type { EditDraft } from './edit-request.ts';

type Props = { preorder: StaffPreorder; leaveGuard: RefObject<(() => void) | null>; onSave: (draft: EditDraft) => void; onClose: () => void };

function Field({ id, label, error, help, ...input }: { id: string; label: string; error?: string; help?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const described = [help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(' ');
  return <div className="edit-field">
    <label htmlFor={id}>{label}</label>
    <input id={id} autoComplete="off" aria-invalid={error ? true : undefined} aria-describedby={described || undefined} {...input} />
    {help && <p id={`${id}-help`} className="edit-help">{help}</p>}
    {error && <p id={`${id}-error`} className="field-error">{error}</p>}
  </div>;
}

export default function EditRequest({ preorder, leaveGuard, onSave, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const keepEditing = useRef<HTMLButtonElement>(null);
  const lastField = useRef<HTMLElement | null>(null); // A11Y-07
  const pressing = useRef(false); // N1: a field being clicked must not move under the pointer
  const [alert, setAlert] = useState({ text: '', attempt: 0 }); // A11Y-08: changes only on Save
  const [original] = useState(() => draftOf(preorder));
  const [draft, setDraft] = useState(original);
  const [tried, setTried] = useState(false);
  const [discarding, setDiscarding] = useState(false);

  // No close() on cleanup: it would fire onClose during React's development double mount.
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    title.current?.focus();
  }, []);
  useEffect(() => { if (discarding) keepEditing.current?.focus(); }, [discarding]);

  const errors = editErrors(preorder, draft);
  const valid = Object.keys(errors).length === 0;
  const preview = valid ? previewEdit(preorder, draft) : null;
  const touched = JSON.stringify(draft) !== JSON.stringify(original);
  // CR-10: before Save, a field shows its error once that field has been changed.
  const changed = (key: string) => key.startsWith('quantity-')
    ? draft.quantities.join() !== original.quantities.join()
    : String(draft[key as keyof EditDraft]) !== String(original[key as keyof EditDraft]);
  const shown: Record<string, string> = tried ? errors : Object.fromEntries(Object.entries(errors).filter(([key]) => changed(key)));
  useEffect(() => {
    leaveGuard.current = touched ? () => setDiscarding(true) : null;
    return () => { leaveGuard.current = null; };
  }, [touched, leaveGuard]);
  const room = preorder.roomId ? findRoom(preorder.outletId, preorder.roomId) : undefined;
  const crowded = room && room.capacity !== null && Number(draft.guests) > room.capacity;
  const spend = preview && minSpendStatus(preview.next);

  const set = (change: Partial<EditDraft>) => { setDraft(current => ({ ...current, ...change })); setDiscarding(false); setAlert(current => ({ ...current, text: '' })); };
  const setQuantity = (index: number, value: string) => set({ quantities: draft.quantities.map((old, i) => i === index ? value : old) });
  const chooseEquipment = (id: string) => set({ equipment: id ? [id] : [] });

  const leave = () => { if (touched) setDiscarding(true); else dialog.current?.close(); };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (!valid) {
      setAlert(current => ({ text: Object.values(errors)[0], attempt: current.attempt + 1 }));
      const field = dialog.current?.querySelector<HTMLInputElement>(`#edit-${Object.keys(errors)[0]}`);
      field?.focus();
      // A11Y-03: the error makes the footer taller, so scroll once it is on the screen.
      requestAnimationFrame(() => field?.closest('.edit-field, .edit-line')?.scrollIntoView({ block: 'nearest' }));
      return;
    }
    if (!preview?.details.length) {
      setAlert(current => ({ text: 'Nothing has been changed yet.', attempt: current.attempt + 1 }));
      return;
    }
    leaveGuard.current = null;
    onSave(draft);
    dialog.current?.close();
  };

  return <dialog ref={dialog} className="edit-dialog" aria-labelledby="edit-title" onClose={onClose}
    onKeyDownCapture={() => { pressing.current = false; }}
    // CR-03: Chrome does not let a second Escape be stopped in onCancel, so the key is stopped here.
    onKeyDown={event => { if (event.key === 'Escape' && touched) { event.preventDefault(); setDiscarding(true); } }}
    onCancel={event => { if (touched) { event.preventDefault(); setDiscarding(true); } }}>
    <form onSubmit={submit} noValidate>
      <div className="edit-body" onPointerDown={() => { pressing.current = true; }} onPointerUp={() => { pressing.current = false; }}
        onPointerCancel={() => { pressing.current = false; }} onKeyDown={() => { pressing.current = false; }} onFocus={event => {
        const field = event.target as HTMLElement;
        if (!field.matches('input, textarea')) return;
        lastField.current = field;
        // A11Y-03: show the whole field with its label above the footer, unless it was focused by a press (N1).
        if (!pressing.current && field.matches(':focus-visible')) field.closest('.edit-field, .edit-line, .edit-check')?.scrollIntoView({ block: 'nearest' });
      }}>
        <h2 id="edit-title" ref={title} tabIndex={-1}>Edit {preorder.reference}</h2>
        <p className="edit-help">The customer is not told automatically. Let them know on WhatsApp.</p>

        <Field id="edit-guests" label="Guests" inputMode="numeric" value={draft.guests} error={shown.guests}
          help={crowded ? `More than the usual ${room.capacity} for the ${room.name}. Check that the group fits.` : undefined}
          onChange={event => set({ guests: event.target.value })} />

        <fieldset>
          <legend>Quantities</legend>
          <p id="edit-quantities-help" className="edit-help">Set a quantity to 0 to remove it. Prices stay as they were ordered.</p>
          {preorder.items.map((line, index) => {
            const id = `edit-quantity-${index}`;
            const error = shown[`quantity-${index}`];
            const removed = /^0+$/.test(draft.quantities[index]);
            const described = ['edit-quantities-help', removed && `${id}-removed`, error && `${id}-error`].filter(Boolean).join(' ');
            return <div key={index} className="edit-line">
              <label htmlFor={id}>{line.itemName}
                {line.selectionSummary.length > 0 && <span className="edit-help">{line.selectionSummary.map(choice => choice.trim()).join(', ')}</span>}
                {line.note && <span className="edit-help">Note: {line.note}</span>}
                <span className="edit-help">{money(line.unitPriceSen)} each</span></label>
              <input id={id} inputMode="numeric" autoComplete="off" value={draft.quantities[index]}
                aria-invalid={error ? true : undefined} aria-describedby={described}
                onChange={event => setQuantity(index, event.target.value)} />
              {removed && <p id={`${id}-removed`} className="line-removed">Will be removed</p>}
              {error && <p id={`${id}-error`} className="field-error">{error}</p>}
            </div>;
          })}
        </fieldset>

        {canAddEquipment(preorder) && <fieldset>
          <legend>Equipment</legend>
          <p className="edit-help">Only Section S has equipment. Add it when you give the group Section S or the customer asks for it.</p>
          <label className="edit-check">
            <input type="radio" name="edit-equipment" checked={draft.equipment.length === 0} onChange={() => chooseEquipment('')} />
            <span>No equipment</span>
          </label>
          {equipmentOptions.map(option => {
            const stored = preorder.extras.find(extra => extra.extraId === option.id);
            return <label key={option.id} className="edit-check">
              <input type="radio" name="edit-equipment" checked={draft.equipment.includes(option.id)} onChange={() => chooseEquipment(option.id)} />
              <span>{option.name}</span><span className="nowrap">{money(stored?.unitPriceSen ?? option.priceSen)}</span>
            </label>;
          })}
        </fieldset>}

        {canAdjustTerms(preorder) && <fieldset className="edit-terms">
          <legend>Room terms</legend>
          <Field id="edit-minSpend" label="Minimum spend (RM)" inputMode="decimal" value={draft.minSpend} error={shown.minSpend}
            onChange={event => set({ minSpend: event.target.value })} />
          <Field id="edit-deposit" label="Deposit (RM)" inputMode="decimal" value={draft.deposit} error={shown.deposit}
            onChange={event => set({ deposit: event.target.value })} />
        </fieldset>}

        <div className="edit-field">
          <label htmlFor="edit-notes">Notes</label>
          <textarea id="edit-notes" rows={4} maxLength={maxNotesLength} value={draft.notes} aria-invalid={shown.notes ? true : undefined}
            aria-describedby={shown.notes ? 'edit-notes-error' : undefined} onChange={event => set({ notes: event.target.value })} />
          {shown.notes && <p id="edit-notes-error" className="field-error">{shown.notes}</p>}
        </div>
      </div>

      <div className="edit-foot">
        <p className="edit-total"><span>Estimated total</span><strong>{preview ? money(preview.next.totalSen) : 'Check the highlighted fields'}</strong></p>
        {spend && !spend.met && <p className="edit-short">{money(spend.shortSen)} below minimum spend (guidance only).</p>}
        <div className="field-error" role="alert">{alert.text && <p key={alert.attempt}>{alert.text}</p>}</div>
        {discarding
          ? <div key="discard" className="dialog-actions" role="group" aria-labelledby="discard-question">
            <p id="discard-question">Discard your changes?</p>
            <button type="button" ref={keepEditing} className="secondary-button" onClick={() => { setDiscarding(false); (lastField.current ?? title.current)?.focus(); }}>Keep editing</button>
            <button type="button" className="danger-button" onClick={() => dialog.current?.close()}>Discard changes</button>
          </div>
          : <div key="actions" className="dialog-actions">
            <button type="button" className="secondary-button" onClick={leave}>Close</button>
            <button type="submit" className="primary-button">Save changes</button>
          </div>}
      </div>
    </form>
  </dialog>;
}
