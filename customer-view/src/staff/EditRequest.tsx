// FE-228, FE-230, FE-232: the edit dialog. The rules and sums are in edit-request.ts.
import { dishName } from './format.ts';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { FormEvent, InputHTMLAttributes, RefObject } from 'react';
import { money } from '../menu.ts';
import { extraHourSen, findRoom, maxExtraHours, roomsFor } from '../rooms.ts';
import { minSpendStatus } from './staff-logic.ts';
import type { StaffPreorder } from './staff-logic.ts';
import { canChooseEquipment, takesSection, canAdjustTerms, draftOf, takesExtraHours, editErrors, equipmentOptions, maxNotesLength, previewEdit, priceAdded } from './edit-request.ts';
import AddDish from './AddDish';
import Stepper from './Stepper';
import { formatPhoneComplete, formatPhoneInput } from '../phone.ts';
import { lineParts, partLabel } from './order-lines.ts';
import type { EditDraft } from './edit-request.ts';

type Props = { preorder: StaffPreorder; leaveGuard: RefObject<(() => void) | null>; onSave: (draft: EditDraft) => Promise<string | null>; onClose: () => void };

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
  const [saving, setSaving] = useState(false); // step 2c: waiting for the server; Save cannot be pressed twice
  const notesBox = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const box = notesBox.current;
    if (!box) return;
    box.style.height = 'auto';
    box.style.height = `${box.scrollHeight + box.offsetHeight - box.clientHeight}px`;
  }, [draft.notes]);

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
    ? draft.quantities.join() !== original.quantities.join() || draft.added.length > 0
    : key.startsWith('added-') ? true
    : String(draft[key as keyof EditDraft]) !== String(original[key as keyof EditDraft]);
  // FE-303 (user, 25 Nov 2026): like the customer form, the phone error waits until staff leave the box (or press Save),
  // so a number is not marked wrong while it is still being typed. Fixing it clears the error at once.
  const [phoneLeft, setPhoneLeft] = useState(false);
  const shown: Record<string, string> = tried ? errors : Object.fromEntries(Object.entries(errors)
    .filter(([key]) => changed(key) && (key !== 'phone' || phoneLeft)));
  useEffect(() => {
    leaveGuard.current = touched ? () => setDiscarding(true) : null;
    return () => { leaveGuard.current = null; };
  }, [touched, leaveGuard]);
  // FE-280: the seating as chosen in the editor (it may differ from the stored one)
  const roomUnchanged = draft.roomId === original.roomId;
  const spend = preview && minSpendStatus(preview.next);

  const set = (change: Partial<EditDraft>) => { setDraft(current => ({ ...current, ...change })); setDiscarding(false); setAlert(current => ({ ...current, text: '' })); };
  const setQuantity = (index: number, value: string) => set({ quantities: draft.quantities.map((old, i) => i === index ? value : old) });
  const chooseEquipment = (id: string) => set({ equipment: id ? [id] : [] });

  const leave = () => { if (touched) setDiscarding(true); else dialog.current?.close(); };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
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
    // Step 2c (BE-034): the dialog closes only once the server has saved the edit; a refusal is shown here in words.
    setSaving(true);
    const refusal = await onSave(draft);
    setSaving(false);
    if (refusal) {
      setAlert(current => ({ text: `Not saved. ${refusal}`, attempt: current.attempt + 1 }));
      return;
    }
    leaveGuard.current = null;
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

        {/* FE-273 (user, 24 Nov 2026): everything can be changed except the outlet. */}
        <div className="edit-terms">
          <Field id="edit-date" label="Date" type="date" value={draft.date} error={shown.date} onChange={event => set({ date: event.target.value })} />
          <Field id="edit-time" label="Arrival time" type="time" value={draft.time} error={shown.time} onChange={event => set({ time: event.target.value })} />
          {/* FE-282 (user, 25 Nov 2026): staff set any number of guests; no room capacity or group-size rule here */}
          <div className="edit-field"><label htmlFor="edit-guests">Guests</label>
            <Stepper id="edit-guests" label="guest" min={1} value={draft.guests} invalid={!!shown.guests} describedBy={shown.guests ? 'edit-guests-error' : undefined}
              onChange={value => set({ guests: value })} />
            {shown.guests && <p id="edit-guests-error" className="field-error">{shown.guests}</p>}</div>
        </div>
        <div className="edit-terms">
          {/* FE-282: the name and phone are typed the way the customer form types them (FE-264 capitals; phone spacing) */}
          <Field id="edit-name" label="Customer name" value={draft.name} maxLength={120} error={shown.name} autoCapitalize="words"
            onChange={event => set({ name: event.target.value.replace(/(^|\s)(\p{Ll})/gu, (_, space: string, letter: string) => space + letter.toUpperCase()) })} />
          <Field id="edit-phone" label="Phone" type="tel" inputMode="tel" value={draft.phone} maxLength={30} error={shown.phone} placeholder="012-345 6789"
            onChange={event => {
              const value = event.target.value;
              if (!/^[+\d\s().-]*$/.test(value)) return;
              const deleting = (event.nativeEvent as InputEvent).inputType?.startsWith('delete');
              const atEnd = event.target.selectionStart === value.length;
              set({ phone: !deleting && atEnd ? formatPhoneInput(value) : value });
            }}
            onBlur={() => { set({ phone: formatPhoneComplete(draft.phone) }); setPhoneLeft(true); }} />
        </div>

        {/* FE-280 (user, 24 Nov 2026): staff choose where the group sits and the section; the outlet cannot change. */}
        <div className="edit-terms">
          <div className="edit-field"><label htmlFor="edit-roomId">Seating</label>
            <select id="edit-roomId" value={draft.roomId} onChange={event => set({ roomId: event.target.value, section: '' })}>
              {roomsFor(preorder.outletId).map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
            </select>
            {!roomUnchanged && <p className="edit-help">Minimum spend, deposit and extras follow the new seating.</p>}</div>
          {/* FE-300: the section is free text at every outlet */}
          {takesSection(preorder.outletId, draft.roomId) && <Field id="edit-section" label="Section or tables" value={draft.section} maxLength={60}
                placeholder="For example B, or C3-C5" error={shown.section} onChange={event => set({ section: event.target.value })} />}
        </div>

        <fieldset>
          <legend>Quantities</legend>
          <p id="edit-quantities-help" className="edit-help">Set a quantity to 0 to remove it. Prices stay as they were ordered.</p>
          {preorder.items.map((line, index) => {
            const id = `edit-quantity-${index}`;
            const error = shown[`quantity-${index}`];
            const removed = /^0+$/.test(draft.quantities[index]);
            const described = ['edit-quantities-help', removed && `${id}-removed`, error && `${id}-error`].filter(Boolean).join(' ');
            return <div key={index} className="edit-line">
              <label htmlFor={id}>{dishName(line.itemName)}
                {lineParts(preorder.outletId, line).length > 0 && <span className="edit-help">{lineParts(preorder.outletId, line).map(partLabel).join(', ')}</span>}
                {line.note && <span className="edit-help">Note : {line.note}</span>}
                <span className="edit-help">{money(line.unitPriceSen)} each</span></label>
              <Stepper id={id} label={dishName(line.itemName)} value={draft.quantities[index]} invalid={!!error} describedBy={described}
                onChange={value => setQuantity(index, value)} />
              {removed && <p id={`${id}-removed`} className="line-removed">Will be removed</p>}
              {error && <p id={`${id}-error`} className="field-error">{error}</p>}
            </div>;
          })}
          {/* FE-280: dishes added here, then the search to add more */}
          {draft.added.map((line, index) => {
            const priced = priceAdded(preorder.outletId, line);
            const id = `edit-added-${index}`;
            const error = shown[`added-${index}`];
            return <div key={index} className="edit-line added-line">
              <label htmlFor={id}><span className="added-tag">New</span> {priced?.item.name ?? 'Dish not on the menu'}
                {priced && priced.evaluated.parts.length > 0 && <span className="edit-help">{priced.evaluated.parts.map(partLabel).join(', ')}</span>}
                {line.note && <span className="edit-help">Note : {line.note}</span>}
                {priced && <span className="edit-help">{money(priced.unitPriceSen)} each, today's menu price</span>}</label>
              <Stepper id={id} label={priced?.item.name ?? 'dish'} min={1} value={line.quantity} invalid={!!error}
                onChange={value => set({ added: draft.added.map((old, i) => i === index ? { ...old, quantity: value } : old) })} />
              <button type="button" className="text-button" onClick={() => set({ added: draft.added.filter((_, i) => i !== index) })}>Remove</button>
              {error && <p className="field-error">{error}</p>}
            </div>;
          })}
        </fieldset>

        <fieldset>
          <legend>Add from the menu <span className="optional">(optional)</span></legend>
          <AddDish outletId={preorder.outletId} onAdd={line => set({ added: [...draft.added, line] })} />
        </fieldset>

        {canChooseEquipment(preorder.outletId, draft.roomId) && <fieldset>
          <legend>Equipment</legend>
          {takesSection(preorder.outletId, draft.roomId)
            && <p className="edit-help">In the main dining area only Section S has equipment. Add it when you give the group Section S or the customer asks for it.</p>}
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

        {/* BE-037: extra hours for an event room with fixed hours; the room is held for them too */}
        {takesExtraHours(findRoom(preorder.outletId, draft.roomId)) && <fieldset>
          <legend>Extra hours</legend>
          <div className="edit-line">
            <label htmlFor="edit-extraHours">Extra hours
              <span className="edit-help">{money(preorder.extras.find(extra => extra.extraId === 'extra-hour')?.unitPriceSen ?? extraHourSen)} each, up to {maxExtraHours}</span></label>
            <Stepper id="edit-extraHours" label="extra hour" max={maxExtraHours} value={draft.extraHours} invalid={!!shown.extraHours}
              describedBy={shown.extraHours ? 'edit-extraHours-error' : undefined} onChange={value => set({ extraHours: value })} />
            {shown.extraHours && <p id="edit-extraHours-error" className="field-error">{shown.extraHours}</p>}
          </div>
        </fieldset>}

        {roomUnchanged && canAdjustTerms(preorder) && <fieldset className="edit-terms">
          <legend>Room terms</legend>
          <Field id="edit-minSpend" label="Minimum spend (RM)" inputMode="decimal" value={draft.minSpend} error={shown.minSpend}
            onChange={event => set({ minSpend: event.target.value })} />
          <Field id="edit-deposit" label="Deposit (RM)" inputMode="decimal" value={draft.deposit} error={shown.deposit}
            onChange={event => set({ deposit: event.target.value })} />
        </fieldset>}

        <div className="edit-field">
          <label htmlFor="edit-notes">Notes <span className="optional">(optional)</span></label>
          {/* FE-281 (user, 24 Nov 2026): the notes box grows with its text, no dragging */}
          <textarea id="edit-notes" ref={notesBox} rows={2} maxLength={maxNotesLength} value={draft.notes} aria-invalid={shown.notes ? true : undefined}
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
            <button type="submit" className="primary-button" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
          </div>}
      </div>
    </form>
  </dialog>;
}
