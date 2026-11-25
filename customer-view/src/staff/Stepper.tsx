// FE-281 (user, 24 Nov 2026: number boxes like the customer site): a quantity with − and + buttons either side, as the
// customer's dish panel has. Typing a number still works; the value stays text until the editor checks it.
type Props = {
  id: string; value: string; onChange: (value: string) => void; min?: number; max?: number; label: string;
  invalid?: boolean; describedBy?: string;
};

export default function Stepper({ id, value, onChange, min = 0, max = 9999, label, invalid, describedBy }: Props) {
  const number = /^\d+$/.test(value) ? Number(value) : null;
  const step = (by: number) => onChange(String(Math.min(max, Math.max(min, (number ?? min) + by))));
  return <div className="stepper">
    <button type="button" aria-label={`One fewer ${label}`} disabled={number !== null && number <= min} onClick={() => step(-1)}>−</button>
    <input id={id} inputMode="numeric" autoComplete="off" value={value} aria-invalid={invalid ? true : undefined} aria-describedby={describedBy}
      onChange={event => onChange(event.target.value)} />
    <button type="button" aria-label={`One more ${label}`} disabled={number !== null && number >= max} onClick={() => step(1)}>+</button>
  </div>;
}
