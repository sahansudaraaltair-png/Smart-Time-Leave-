# Surge Leadership workspace

Use the seeded Leadership account to open the Executive Overview, Utilisation, Capacity Overview, and Executive Reports. The reporting month and department selection are shared across the four pages. The latest completed month is selected initially. The selected current month ends at today's UTC date. Upcoming capacity always shows the next ten weekdays from tomorrow, independent of the historical selection.

## Metric definitions

- **Population:** current active Employee-role accounts. The existing Teams table supplies department groupings. Active Employees without a team are included in the organisation totals under Unassigned.
- **Confirmed working hours:** approved work from the existing Payroll SQL view. This excludes leave rows, held work on approved leave dates, and sheets with unconfirmed entries or invalid dates. Approved holiday work is included and identified separately. No work source, entry text, or individual identifiers are returned.
- **Scheduled capacity:** active Employee headcount times eight hours per weekday, excluding public holidays. This is a standard-schedule estimate because individual work schedules and historical staffing snapshots do not exist.
- **Available capacity:** scheduled capacity minus approved leave. The same eligible leave days feed HR, Payroll and Leadership, including four-hour half-days. Potentially overlapping or ambiguous leave makes capacity and utilisation unavailable for the affected dates and department. See [Shared reporting rules](reporting-workflow.md).
- **Utilisation:** confirmed working hours divided by available hours. Organisation totals divide the sum of confirmed hours by the sum of available hours. They do not average department percentages.
- **Capacity percentage:** available hours divided by scheduled hours. A zero or unresolved denominator displays a dash.

The API requires an active Leadership account and only responds with department and organisation aggregates. It reuses the restricted Payroll view and existing access to workforce, leave, and holidays. The read-only reporting views supply these figures without exposing individual records. No individual timesheets, leave reasons, activity details, or personal integration data are exposed. The local seed has no approved working-hour rows, so a zero confirmed total is expected until approved work exists.
