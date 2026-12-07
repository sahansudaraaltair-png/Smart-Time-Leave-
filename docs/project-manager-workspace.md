# Surge Project Manager workspace

Use the seeded `pm1@smarttime.test` or `pm2@smarttime.test` account. Sign-in and the role come from the existing Express API. The workspace is read-only and its four feature routes require the `ProjectManager` role.

| Page | Local preview |
|---|---|
| Project overview | Active projects, current-week planned and confirmed hours, variance, grouped comparison, and next-week resource availability. |
| Projects | Assigned portfolio summary and date-filtered effort. Project links open the corresponding employee comparison. |
| Planned vs Actual | Project and date filters, grouped bars, employee breakdown, and overrun indicators. Variance is confirmed actual minus planned. |
| Team Availability | Filtered disciplines and resources, approved full- and half-day leave, and available weekday hours. A resource on multiple selected projects counts once. |
| Project Reports | Read-only filtered effort summary and a local CSV download of the same rows. |

Sample portfolios follow the seed project assignments. Ravi has Client Portal and Internal Tools; Sara has Mobile App. Names only choose independent synthetic portfolios; other accounts see an empty demo. The data uses sample allocations, aggregated confirmed hours, and approved leave. It also reads the existing shared leave demo in the current browser tab when the approved Employee belongs to the selected portfolio. Pending and rejected requests do not reduce capacity. The sample capacity uses eight-hour weekdays; company holidays and live availability are not wired. Availability shares no leave reasons. No raw imported activity, drafts, or approval actions are included.

## SQL/API work remaining

No project business endpoint is available in the Express API today. These pages use synthetic data and never write to the database. A live read API must verify the role and scope every project, resource, effort query, and export by `Projects.ManagerId` using the authenticated user ID. It should aggregate only confirmed timesheet rows and return no raw activity fields or leave reasons. The team needs an agreed per-project and per-person plan/resource allocation model, work-calendar policy, and read grants before connecting these pages. The client-side fixture scope is a preview only; Express must enforce the actual data boundary.
