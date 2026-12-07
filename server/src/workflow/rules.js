const dayMs = 86400000;
const maxId = 2147483647;

function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}

function id(value) {
  if (!/^[1-9]\d{0,9}$/.test(String(value)) || Number(value) > maxId) fail(400, "Invalid record ID.");
  return Number(value);
}

function date(value) {
  if (typeof value !== "string" || !/^(19|20|21)\d{2}-\d{2}-\d{2}$/.test(value)) {
    fail(400, "Choose a valid date.");
  }
  const parsed = new Date(value + "T00:00:00Z");
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    fail(400, "Choose a valid date.");
  }
  return value;
}

function add(dateKey, days) {
  return new Date(Date.parse(dateKey + "T00:00:00Z") + days * dayMs).toISOString().slice(0, 10);
}

function weekday(key) {
  return new Date(key + "T00:00:00Z").getUTCDay();
}

function weekOf(key) {
  return add(key, -((weekday(key) + 6) % 7));
}

// Derive the business date in the configured time zone. Date-only arithmetic uses UTC to avoid clock shifts.
function todayKey() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: process.env.WORKFLOW_TIME_ZONE || "Asia/Colombo",
    dateStyle: "short",
  }).formatToParts(new Date());
  return ["year", "month", "day"].map(type => parts.find(part => part.type === type).value).join("-");
}

function weekKey(value, today) {
  const key = value === undefined ? weekOf(today) : date(value);
  if (weekday(key) !== 1 || key > today) fail(400, "Choose a Monday in the current week or an earlier week.");
  return key;
}

function daysInRange(start, end) {
  const result = [];
  for (let key = start; key <= end; key = add(key, 1)) result.push(key);
  return result;
}

function requestedDays(start, end, duration, holidays) {
  if (end < start || end > add(start, 365) || start.slice(0, 4) !== end.slice(0, 4)) {
    fail(400, "Choose a date range within one calendar year.");
  }
  if (!["full", "half"].includes(duration) || (duration === "half" && start !== end)) {
    fail(400, "Choose one workday for a half-day request.");
  }
  const workdays = daysInRange(start, end).filter(key => weekday(key) !== 0 && weekday(key) !== 6);
  if (!workdays.length || workdays[0] !== start || workdays.at(-1) !== end) {
    fail(400, "Start and end leave on a weekday.");
  }
  if (workdays.some(key => holidays.has(key))) fail(409, "This range includes a public holiday.");
  return workdays.map(date => ({ date, hours: duration === "half" ? 4 : 8 }));
}

function sheetHours(values, week, today) {
  if (!Array.isArray(values) || values.length !== 7 || values.some(
    (hours, index) => typeof hours !== "number" || !Number.isFinite(hours) || hours < 0 ||
      hours > 24 || Math.abs(hours * 10 - Math.round(hours * 10)) > 1e-7 ||
      (hours > 0 && add(week, index) > today),
  )) fail(400, "Enter 0–24 hours per day, with at most one decimal place, for dates up to today.");
  if (!values.some(hours => hours > 0)) fail(400, "Enter working hours for at least one day.");
  return values;
}

function optionalText(value) {
  if (value == null) return "";
  if (typeof value !== "string" || value.trim().length > 300) fail(400, "Use at most 300 characters.");
  return value.trim();
}

module.exports = { fail, id, date, add, weekday, weekOf, todayKey, weekKey, daysInRange, requestedDays, sheetHours, optionalText };
