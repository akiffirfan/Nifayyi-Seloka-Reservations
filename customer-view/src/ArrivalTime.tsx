import { useEffect, useRef, useState } from 'react';
import { formatVisitTime } from './visit';

export default function ArrivalTime({ value, times, onChange, invalid, describedBy }: {
  value: string; times: string[]; onChange: (value: string) => void; invalid: boolean; describedBy: string;
}) {
  const [open, setOpen] = useState(false);
  const [hour, setHour] = useState('12');
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const hours = ['12', '13', '14', '15', '16', '17', '18', '19', '20', '21', '22', '23'];
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) { if (!root.current?.contains(event.target as Node)) setOpen(false); }
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  return <div className="arrival-clock" ref={root} onKeyDown={event => { if (event.key === 'Escape') { setOpen(false); trigger.current?.focus(); } }}>
    <button ref={trigger} id="visit-time" name="time" type="button" className="clock-trigger" aria-haspopup="dialog" aria-expanded={open} aria-invalid={invalid} aria-describedby={describedBy} onClick={() => {
      if (!open) setHour(value.slice(0, 2) || times[0]?.slice(0, 2) || '12');
      setOpen(!open);
    }}><span>{value ? formatVisitTime(value) : '--:-- --'}</span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="12" r="8" /><path d="M12 7v5l3 2" /></svg></button>
    {open && <div className="clock-popup" role="dialog" aria-label="Choose arrival time">
      <div className="clock-columns">
        <div role="group" aria-label="Hour">{hours.map(h => <button type="button" key={h} disabled={!times.some(time => time.startsWith(`${h}:`))} aria-pressed={hour === h} onClick={() => setHour(h)}>{String(Number(h) % 12 || 12).padStart(2, '0')}</button>)}</div>
        <div role="group" aria-label="Minute">{['00', '15', '30', '45'].map(minute => <button type="button" key={minute} disabled={!times.includes(`${hour}:${minute}`)} aria-pressed={value === `${hour}:${minute}`} onClick={() => { onChange(`${hour}:${minute}`); setOpen(false); trigger.current?.focus(); }}>{minute}</button>)}</div>
        <div role="group" aria-label="Period"><button type="button" disabled>AM</button><button type="button" aria-pressed="true">PM</button></div>
      </div>
      <p>Select an hour, then minutes.</p>
    </div>}
  </div>;
}
