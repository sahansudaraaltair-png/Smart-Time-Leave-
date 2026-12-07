export function addDays(date, days) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

export function dateKey(date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, index) => index === 0 ? String(part) : String(part).padStart(2, "0"))
    .join("-");
}

// Build local calendar dates from their parts so UTC parsing cannot shift a date back one day in the browser.
export function fromDateKey(key) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function formatDate(key, options = { month: "short", day: "numeric" }) {
  return new Intl.DateTimeFormat(undefined, options).format(fromDateKey(key));
}

export function startOfWeek(date) {
  return addDays(date, -((date.getDay() + 6) % 7));
}

export function workingDays(start, end) {
  if (!start || !end || end < start) return 0;

  const first = fromDateKey(start);
  const last = fromDateKey(end);
  const elapsed = Math.round((Date.UTC(last.getFullYear(), last.getMonth(), last.getDate()) -
    Date.UTC(first.getFullYear(), first.getMonth(), first.getDate())) / 86400000) + 1;
  const fullWeeks = Math.floor(elapsed / 7);
  const remaining = elapsed % 7;
  let count = fullWeeks * 5;

  for (let index = 0; index < remaining; index += 1) {
    const weekday = (first.getDay() + index) % 7;
    if (weekday > 0 && weekday < 6) count += 1;
  }
  return count;
}
