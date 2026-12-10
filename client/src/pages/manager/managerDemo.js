import { addDays, dateKey, fromDateKey } from "../employee/employeeDates.js";

export const capacityWarning = 0.85;

export function canReview({ status }) {
  return status === "Submitted";
}

// A scheduled workday uses each employee’s standard week and the public holiday calendar.
export function teamDay(team, date) {
  const weekday = fromDateKey(date).getDay();
  const holiday = team.holidays.find(item => item.date === date);
  const working = weekday !== 0 && weekday !== 6 && !holiday;
  const members = team.members.map(member => ({ ...member, scheduled: working ? member.planned / 5 : 0 }));
  const planned = members.reduce((sum, member) => sum + member.scheduled, 0);
  const standardDay = team.members.reduce((sum, member) => sum + member.planned / 5, 0);
  return { date, holiday, working, members, planned, ratio: standardDay ? planned / standardDay : null };
}

export function teamWeek(team, start) {
  const first = fromDateKey(start);
  return Array.from({ length: 5 }, (_, index) => teamDay(team, dateKey(addDays(first, index))));
}

export function getManagerMetrics(team, requests) {
  const today = teamDay(team, team.today);
  const nextWeek = teamWeek(team, team.nextWeekStart);
  const nextPlanned = nextWeek.reduce((sum, day) => sum + day.planned, 0);
  const previousWeek = dateKey(addDays(fromDateKey(team.weekStart), -7));
  const timesheets = requests.filter(item => item.type === "Timesheet");
  return {
    today, nextWeek, nextPlanned,
    pending: requests.filter(canReview).length,
    overdue: team.members.filter(({ id }) => !timesheets.some(sheet => sheet.memberId === id &&
      sheet.start === previousWeek && ["Submitted", "Approved"].includes(sheet.status))).length,
    logged: timesheets.filter(sheet => sheet.start === team.weekStart).reduce((sum, item) => sum + item.hours, 0),
    planned: teamWeek(team, team.weekStart).reduce((sum, day) => sum + day.planned, 0),
  };
}
