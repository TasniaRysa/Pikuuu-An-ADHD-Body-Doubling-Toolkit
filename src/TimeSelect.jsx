const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"));

// value and onChange use 24-hour "HH:mm"; the dropdowns show 12-hour time.
export default function TimeSelect({ label, value, onChange, disabled = false }) {
  const [hour24, minute] = value ? value.split(":") : ["", ""];
  const hour = value ? String(Number(hour24) % 12 || 12) : "";
  const period = value ? (Number(hour24) < 12 ? "AM" : "PM") : "";

  function update(change) {
    const next = { hour: hour || "12", minute: minute || "00", period: period || "AM", ...change };
    const hours = (Number(next.hour) % 12) + (next.period === "PM" ? 12 : 0);
    onChange(`${String(hours).padStart(2, "0")}:${next.minute}`);
  }

  return (
    <span className="time-select" role="group" aria-label={label}>
      <select aria-label={`${label} hour`} disabled={disabled} value={hour} onChange={(event) => update({ hour: event.target.value })}>
        <option value="" disabled>Hour</option>
        {HOURS.map((item) => <option key={item}>{item}</option>)}
      </select>
      <select aria-label={`${label} minute`} disabled={disabled} value={minute} onChange={(event) => update({ minute: event.target.value })}>
        <option value="" disabled>Min</option>
        {MINUTES.map((item) => <option key={item}>{item}</option>)}
      </select>
      <select aria-label={`${label} AM or PM`} disabled={disabled} value={period} onChange={(event) => update({ period: event.target.value })}>
        <option value="" disabled>AM/PM</option>
        <option>AM</option>
        <option>PM</option>
      </select>
    </span>
  );
}