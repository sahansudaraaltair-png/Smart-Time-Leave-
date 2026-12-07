import { addDays, dateKey, fromDateKey } from "../employee/employeeDates.js";

export const capacityWarning = 0.85;

export function canReview({ type, status }) {
  return type === "Leave" ? status === "Pending" : status === "Submitted";
}

export function leaveDays(request) {
  return request.days + (request.days === 1 ? " workday" : " workdays");
}

// The calendar and capacity charts share this estimate. Half-day leave can show someone as both partly available and on leave.
export function teamDay(team, requests, date) {
  const weekday = fromDateKey(date).getDay();
  const holiday = team.holidays.find(item => item.date === date);
  const working = weekday !== 0 && weekday !== 6 && !holiday;
  const approved = requests.filter(item => item.type === "Leave" && item.status === "Approved");
  const members = team.members.map(member => {
    const leaves = approved.filter(item => item.memberId === member.id &&
      item.dates.some(day => day.date === date));
    const leaveHours = leaves.reduce((sum, item) => sum + item.dates.find(day => day.date === date).hours, 0);
    const scheduled = working ? member.planned / 5 : 0;
    return { ...member, leave: leaveHours ? { days: Math.min(leaveHours, 8) / 8 } : null, scheduled,
      availableHours: Math.max(0, scheduled - leaveHours) };
  });
  const planned = members.reduce((sum, member) => sum + member.scheduled, 0);
  const availableHours = members.reduce((sum, member) => sum + member.availableHours, 0);
  return { date, holiday, working, members, planned, availableHours,
    available: members.filter(member => member.availableHours > 0),
    away: working ? members.filter(member => member.leave) : [],
    ratio: planned ? availableHours / planned : null };
}

export function teamWeek(team, requests, start) {
  const first = fromDateKey(start);
  return Array.from({ length: 5 }, (_, index) => teamDay(team, requests, dateKey(addDays(first, index))));
}

export function getManagerMetrics(team, requests) {
  const today = teamDay(team, requests, team.today);
  const nextWeek = teamWeek(team, requests, team.nextWeekStart);
  const nextPlanned = nextWeek.reduce((sum, day) => sum + day.planned, 0);
  const nextAvailable = nextWeek.reduce((sum, day) => sum + day.availableHours, 0);
  const previousWeek = dateKey(addDays(fromDateKey(team.weekStart), -7));
  const timesheets = requests.filter(item => item.type === "Timesheet");
  return {
    today, nextWeek, nextPlanned, nextAvailable,
    nextRatio: nextPlanned ? nextAvailable / nextPlanned : null,
    pending: requests.filter(canReview).length,
    overdue: team.members.filter(({ id }) => !timesheets.some(sheet => sheet.memberId === id &&
      sheet.start === previousWeek && ["Submitted", "Approved"].includes(sheet.status))).length,
    logged: timesheets.filter(sheet => sheet.start === team.weekStart).reduce((sum, item) => sum + item.hours, 0),
    planned: teamWeek(team, requests, team.weekStart).reduce((sum, day) => sum + day.planned, 0),
  };
}

export function leaveReview(team, requests, request) {
  const days = new Set(request.dates.map(day => day.date));
  const holidays = team.holidays.filter(item => item.date >= request.start && item.date <= request.end &&
    ![0, 6].includes(fromDateKey(item.date).getDay()));
  const clashes = requests.filter(item => item.memberId !== request.memberId && item.type === "Leave" &&
    item.status === "Approved" && item.dates.some(day => days.has(day.date)));
  const balance = request.balanceBefore;
  const problems = [];
  if (request.allocationUnknown) problems.push("This request needs a valid daily allocation.");
  if (holidays.length) problems.push("This request includes a public holiday.");
  if (balance === null || request.days > balance) problems.push("The assigned balance does not cover this request.");
  return { balance, holidays, clashes, problems };
}
