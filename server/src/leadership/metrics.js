const hoursPerDay = 8;
const dayMs = 86400000;

function dateKey(date) {
  return date.toISOString().slice(0, 10);
}

function parseDate(key) {
  return new Date(key + "T00:00:00Z");
}

function shiftMonth(month, offset) {
  return dateKey(new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + offset, 1))).slice(0, 7);
}

function weekDay(key) {
  const day = parseDate(key).getUTCDay();
  return day !== 0 && day !== 6;
}

function workdays(from, to, holidays) {
  if (from > to) return 0;
  const first = parseDate(from);
  const last = parseDate(to);
  const span = Math.round((last - first) / dayMs) + 1;
  let total = Math.floor(span / 7) * 5;
  for (let i = 0; i < span % 7; i += 1) {
    if (weekDay(dateKey(new Date(first.getTime() + i * dayMs)))) total += 1;
  }
  for (const holiday of holidays) {
    if (holiday >= from && holiday <= to && weekDay(holiday)) total -= 1;
  }
  return total;
}

function reportWindow(month, now = new Date()) {
  const today = dateKey(now);
  const current = today.slice(0, 7);
  const picked = month ?? shiftMonth(current, -1);
  if (typeof picked !== "string" || !/^(19\d\d|20\d\d)-(0[1-9]|1[0-2])$/.test(picked) || picked > current) return null;

  const months = Array.from({ length: 6 }, (_, index) => shiftMonth(picked, index - 5));
  const nextMonth = shiftMonth(picked, 1) + "-01";
  const last = dateKey(new Date(parseDate(nextMonth).getTime() - dayMs));
  const to = last > today ? today : last;
  const upcoming = [];
  for (let offset = 1; upcoming.length < 10; offset += 1) {
    const date = dateKey(new Date(parseDate(today).getTime() + offset * dayMs));
    if (weekDay(date)) upcoming.push(date);
  }
  return { month: picked, current, today, from: picked + "-01", to, months, upcoming };
}

function ratio(numerator, denominator) {
  return numerator != null && denominator > 0 ? numerator / denominator : null;
}

function leaveCapacity(cohort, groups, from, to, holidays) {
  const planned = cohort.headcount * workdays(from, to, holidays) * hoursPerDay;
  let approvedLeave = 0;
  let unresolved = 0;

  for (const item of groups) {
    if (item.department !== cohort.id || item.from > to || item.to < from) continue;
    if (!item.issue) {
      approvedLeave += Number(item.hours);
      continue;
    }
    if (item.issue === "Holiday") continue;
    const included = workdays(item.from < from ? from : item.from, item.to > to ? to : item.to, holidays);
    if (included) unresolved += Number(item.count);
  }

  // Withhold ratios if the leave deduction is uncertain. A guessed denominator would distort utilisation.
  if (approvedLeave > planned) unresolved += 1;
  return { planned, approvedLeave: unresolved ? null : approvedLeave, available: unresolved ? null : planned - approvedLeave, unresolved };
}

function summarize(rows) {
  const unresolved = rows.reduce((sum, row) => sum + row.unresolved, 0);
  const planned = rows.reduce((sum, row) => sum + row.planned, 0);
  const confirmedHours = rows.reduce((sum, row) => sum + (row.confirmedHours ?? 0), 0);
  const heldWorkHours = rows.reduce((sum, row) => sum + (row.heldWorkHours ?? 0), 0);
  const holidayWorkHours = rows.reduce((sum, row) => sum + (row.holidayWorkHours ?? 0), 0);
  const available = unresolved ? null : rows.reduce((sum, row) => sum + row.available, 0);
  const approvedLeave = unresolved ? null : rows.reduce((sum, row) => sum + row.approvedLeave, 0);
  return {
    planned, confirmedHours, heldWorkHours, holidayWorkHours, available, approvedLeave, unresolved,
    // Use total hours so larger departments have their proper weight in the organisation figure.
    utilisation: ratio(confirmedHours, available),
    capacity: ratio(available, planned),
  };
}

function buildAnalytics(window, departments, work, leave, holidays, selected) {
  const cohort = selected == null ? departments : departments.filter(({ id }) => id === selected);
  const holidaySet = new Set(holidays.map(({ date }) => date));
  const holidayNames = new Map(holidays.map(({ date, name }) => [date, name]));

  function monthRows(month) {
    const from = month + "-01";
    const end = dateKey(new Date(parseDate(shiftMonth(month, 1) + "-01").getTime() - dayMs));
    const to = end > window.today ? window.today : end;
    const confirmed = new Map(work.filter(item => item.month === month).map(item => [item.department, item]));
    return cohort.map(({ id, name, headcount }) => {
      const totals = summarize([{
        ...leaveCapacity({ id, headcount }, leave, from, to, holidaySet),
        confirmedHours: Number(confirmed.get(id)?.hours) || 0,
        heldWorkHours: Number(confirmed.get(id)?.heldWorkHours) || 0,
        holidayWorkHours: Number(confirmed.get(id)?.holidayWorkHours) || 0,
      }]);
      return { id, name, headcount, ...totals };
    });
  }

  const rows = monthRows(window.month);
  const summary = summarize(rows);
  const trend = window.months.map((month) => {
    const totals = summarize(month === window.month ? rows : monthRows(month));
    return { month, confirmedHours: totals.confirmedHours, heldWorkHours: totals.heldWorkHours, utilisation: totals.utilisation };
  });
  const upcoming = window.upcoming.map((date) => {
    const totals = summarize(cohort.map((group) => leaveCapacity(group, leave, date, date, holidaySet)));
    return { date, holiday: holidayNames.get(date) ?? null, available: totals.available, planned: totals.planned, capacity: totals.capacity };
  });
  return {
    period: { month: window.month, from: window.from, to: window.to, current: window.current },
    departments: departments.map(({ id, name }) => ({ id, name })),
    rows, trend, upcoming,
    summary: { ...summary, departments: rows.filter(({ id }) => id !== 0).length, headcount: rows.reduce((sum, row) => sum + row.headcount, 0) },
  };
}

module.exports = { reportWindow, workdays, buildAnalytics };
