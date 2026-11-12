import { useState } from 'react';
import { formatVisitTime } from './visit';

// Tap-to-choose time picker (FE-069). Hours are shown as buttons; picking an
// hour reveals its quarter-hour slots. Only times in `times` (from
// bookingTimes) are offered, so a customer cannot pick a time that isn't open.
export default function ArrivalTime({ value, times, onChange, invalid, describedBy, labelId }: {
  value: string; times: string[]; onChange: (value: string) => void; invalid: boolean; describedBy: string; labelId: string;
}) {
  const hours = [...new Set(times.map(time => time.slice(0, 2)))];
  const [picked, setPicked] = useState('');
  const hour = picked && hours.includes(picked) ? picked : value.slice(0, 2);
  const label = (h: string) => `${Number(h) % 12 || 12} ${Number(h) < 12 ? 'AM' : 'PM'}`;

  if (!times.length) return <p className="time-empty" id="visit-time" aria-describedby={describedBy}>Choose a date first to see times.</p>;

  return <div className={`time-picker${invalid ? ' is-invalid' : ''}`} role="group" aria-invalid={invalid || undefined} aria-labelledby={labelId} aria-describedby={describedBy}>
    {([['Afternoon', hours.filter(h => Number(h) < 18)], ['Evening', hours.filter(h => Number(h) >= 18)]] as const).filter(([, group]) => group.length).map(([name, group]) =>
      <div className="time-group" key={name}><span className="time-group-label" id={`time-${name}`}>{name}</span>
        <div className="time-chips" role="group" aria-labelledby={`time-${name}`}>
          {group.map(h => <button type="button" key={h} id={h === hours[0] ? 'visit-time' : undefined} name={h === hours[0] ? 'time' : undefined}
            className="time-chip" aria-pressed={hour === h} onClick={() => setPicked(h)}>{label(h)}</button>)}
        </div></div>)}
    {!value && <p className="time-hint">{hour ? `Now pick a time in the ${label(hour)} hour.` : 'Pick an hour, then a time.'}</p>}
    {hour && <div className="time-chips minutes" role="group" aria-label={`Minutes past ${label(hour)}`}>
      {times.filter(time => time.startsWith(`${hour}:`)).map(time => <button type="button" key={time} className="time-chip"
        aria-pressed={value === time} onClick={() => onChange(time)}>{formatVisitTime(time)}</button>)}
    </div>}
  </div>;
}
