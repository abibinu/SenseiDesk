# SenseiDesk – Karate School & Tournament System

SenseiDesk is a web-based dojo management and tournament scoring platform designed for multi-branch karate academies. It replaces manual attendance registers, paper fee books, and physical tournament score sheets with a unified, role-based system.

* **Academic Context:** Individual MCA Main Project (CP 402, Batch 2025–2027)
* **Author:** Abi Binu
* **Architecture & Design References:**
  * [AGENTS.md](AGENTS.md) — Development rules, vertical slicing workflow, and security guardrails
  * [Master Specification](docs/SENSEIDESK_MASTER_SPEC.md) — Business rules, roles, modules, and academic roadmap
  * [Software Design Document (SDD)](docs/SENSEIDESK_SDD.md) — Relational schema, API contracts, SignalR hub design, and algorithms

---

## Technology Stack

* **Backend (`/backend/SenseiDesk.API`):**
  * ASP.NET Core Web API (.NET 10, controller-based)
  * Entity Framework Core 10 + `Npgsql.EntityFrameworkCore.PostgreSQL`
  * JWT Bearer Authentication (`Microsoft.AspNetCore.Authentication.JwtBearer`) + BCrypt (`BCrypt.Net-Next`)
  * OpenAPI (`Microsoft.AspNetCore.OpenApi`) + Swagger UI (`Swashbuckle.AspNetCore.SwaggerUI` in Development)
  * `QuestPDF` & `QRCoder` (installed for upcoming ID cards, receipts, and certificates)
* **Frontend (`/frontend`):**
  * React 19 + Vite
  * Tailwind CSS v4 (`@tailwindcss/vite`) with Pitch Black AMOLED & Brass theme (`Inter`, `IBM Plex Mono`, `Barlow Condensed`)
  * `react-router-dom`, `axios`, `@microsoft/signalr`, `lucide-react`
* **Database:**
  * PostgreSQL

---

## Repository Structure

```text
SenseiDesk/
├── AGENTS.md
├── README.md
├── docs/
│   ├── SENSEIDESK_MASTER_SPEC.md
│   └── SENSEIDESK_SDD.md
├── backend/
│   ├── SenseiDesk.slnx
│   └── SenseiDesk.API/
│       ├── Controllers/
│       │   ├── AttendanceController.cs
│       │   ├── AuthController.cs
│       │   ├── BeltRanksController.cs
│       │   ├── BeltsController.cs
│       │   ├── BranchesController.cs
│       │   ├── FeesController.cs
│       │   ├── GradingController.cs
│       │   ├── NoticesController.cs
│       │   ├── NotificationsController.cs
│       │   ├── PortalController.cs
│       │   ├── StudentsController.cs
│       │   ├── TournamentsController.cs
│       │   └── UsersController.cs
│       ├── Data/
│       │   ├── AppDbContext.cs
│       │   ├── DbSeeder.cs
│       │   ├── Configurations/
│       │   ├── Entities/
│       │   └── Migrations/
│       ├── Documents/
│       │   ├── FeeReceiptDocument.cs
│       │   └── PromotionCertificateDocument.cs
│       ├── Assets/
│       │   ├── Certificates/blank.jpg
│       │   └── simaa_logo.jpg
│       ├── DTOs/
│       │   ├── Attendance/
│       │   ├── Auth/
│       │   ├── Branches/
│       │   ├── Fees/
│       │   ├── Grading/
│       │   ├── Notices/
│       │   ├── Notifications/
│       │   ├── Portal/
│       │   ├── Students/
│       │   ├── Tournaments/
│       │   └── Users/
│       ├── Hubs/
│       │   └── TournamentHub.cs
│       ├── Services/
│       │   ├── BeltGradingService.cs / IBeltGradingService.cs
│       │   ├── BeltRankService.cs / IBeltRankService.cs
│       │   ├── CallerScope.cs
│       │   ├── CallerScopeService.cs
│       │   ├── DailyReminderBackgroundService.cs
│       │   ├── FeeService.cs / IFeeService.cs
│       │   ├── IAttendanceService.cs / AttendanceService.cs
│       │   ├── IAuthService.cs / AuthService.cs
│       │   ├── IBranchService.cs / BranchService.cs
│       │   ├── IEmailService.cs / SmtpEmailService.cs
│       │   ├── INoticeService.cs / NoticeService.cs
│       │   ├── INotificationService.cs / NotificationService.cs
│       │   ├── IPortalService.cs / PortalService.cs
│       │   ├── IReminderDispatcher.cs / ReminderDispatcher.cs
│       │   ├── IStudentService.cs / StudentService.cs
│       │   ├── ITournamentService.cs / TournamentService.cs
│       │   ├── IUserService.cs / UserService.cs
│       │   ├── IWebPushService.cs / WebPushService.cs
│       │   └── IWkfScoringService.cs / WkfScoringService.cs
│       ├── Utilities/
│       │   └── NumberToWordsConverter.cs
│       └── Program.cs
└── frontend/
    ├── src/
    │   ├── api/
    │   │   ├── axios.js
    │   │   └── signalr.js
    │   ├── components/
    │   │   ├── BeltFeeCalculator.jsx
    │   │   ├── DojoIdCardModal.jsx
    │   │   ├── Layout.jsx
    │   │   ├── ProtectedRoute.jsx
    │   │   └── StudentAlertsBanner.jsx
    │   ├── context/
    │   ├── hooks/
    │   ├── pages/
    │   │   ├── AttendancePage.jsx
    │   │   ├── BeltGradingPage.jsx
    │   │   ├── BranchesPage.jsx
    │   │   ├── DashboardPage.jsx
    │   │   ├── FeesPage.jsx
    │   │   ├── KataScoreboardPage.jsx
    │   │   ├── KumiteScoreboardPage.jsx
    │   │   ├── LoginPage.jsx
    │   │   ├── NoticesPage.jsx
    │   │   ├── StaffPage.jsx
    │   │   ├── StudentPortalPage.jsx
    │   │   ├── StudentsPage.jsx
    │   │   └── TournamentsPage.jsx
    │   └── utils/
    │       ├── apiError.js
    │       ├── browserNotifications.js
    │       ├── studentAlerts.js
    │       ├── validation.js
    │       ├── webPush.js
    │       └── whatsapp.js
    ├── public/
    │   ├── favicon.svg
    │   ├── manifest.webmanifest
    │   ├── pwa-192.png
    │   ├── pwa-512.png
    │   └── sw.js
    ├── .env.example
    ├── index.html
    ├── package.json
    └── vite.config.js
```

---

## Development Progress (Vertical Slices)

### Slice 1: Foundation, Database, Auth & Branches — Completed (Backend & Frontend)
* **Database & Entities:** Implemented `User`, `Branch`, and `BeltRank` entities with fluent `IEntityTypeConfiguration` mappings and `AppDbContext`.
* **Initial Migration:** Created and applied `20261125053622_InitialCreate` to PostgreSQL (`senseidesk_dev`).
* **Database Seeding:** Added `DbSeeder` to populate the 12 default belt ranks (`White`, `Yellow`, `Orange`, `Green`, `Blue`, `Purple`, `Brown III`, `Brown II`, `Brown I`, `Black`, `Black 1st Dan`, `Black 2nd Dan`) and a default `ChiefInstructor` account on startup when the database is empty.
* **Authentication:** Implemented `POST /api/auth/login` and `GET /api/auth/me` using BCrypt password verification and JWT Bearer tokens.
* **Branch Management:** Implemented `BranchesController` (`GET`, `GET /{id}`, `POST`, `PUT /{id}`, `DELETE /{id}` soft delete) restricted to `ChiefInstructor` / `Admin` roles.
* **API Infrastructure:** Configured PostgreSQL (`Npgsql`), JWT Bearer authentication, CORS for the Vite frontend (`http://localhost:5173`), RFC 7807 `ProblemDetails`, OpenAPI (`/openapi/v1.json`), and Swagger UI (`/swagger` in Development).
* **Frontend Auth, Shell & Branches (Slice 1B):** Implemented Axios JWT client with `401` redirect, `AuthContext` with `/api/auth/me` session validation, `ProtectedRoute` with role guards, responsive `Layout` (mobile drawer + desktop sidebar), `LoginPage`, `DashboardPage`, and `BranchesPage` CRUD with create/edit and deactivate modals.
* **Pending in Slice 1:** xUnit tests for `AuthService` and `BranchService`.

### Slice 2: Student Profiles, Dojo ID/QR & Daily Attendance — Completed (Backend & Frontend)
* **Entities & Migration:** Added `Student`, `AttendanceRecord` (unique index on `(StudentId, AttendanceDate)`), and nullable `User.BranchId` via migration `20261202051414_AddStudentsAndAttendance` applied to `senseidesk_dev`.
* **Dojo ID & QR Code:** Auto-generates sequential `SD-{Year}-{Seq:D4}` `DojoIdCode` values on student creation and serves PNG QR codes via `GET /api/students/{id}/qr` (`QRCoder`).
* **Strict Branch Isolation:** Enforces server-side branch scoping from JWT `branchId` claims—`ChiefInstructor` / `Admin` can access all branches, while `BranchInstructor` receives `403 Forbidden` on cross-branch access.
* **Students, Belts & Attendance APIs:** Implemented `StudentsController` (`GET`, `GET /{id}`, `GET /{id}/qr`, `POST`, `PUT /{id}`, `PATCH /{id}/status`), `BeltsController` (`GET /api/belts`), and `AttendanceController` (`GET /api/attendance`, transactional `POST /api/attendance/bulk`, `GET /api/attendance/absentee-alerts`).
* **Frontend Directory, ID Card & Attendance (Slice 2B):** Implemented `StudentsPage` (search, branch/belt filters, Add/Edit modal, status toggle), `DojoIdCardModal` (QR code + print), `AttendancePage` (one-tap `Present`/`Absent`/`Late` toggles, sticky bulk save, and Absentee Alerts tab with `tel:` follow-up links), Dashboard alert count, 10–15 digit phone validation, responsive mobile header, and logout confirmation modal.
* **Pending in Slice 2:** xUnit tests for `StudentService` and `AttendanceService`.

### Slice 2.5: Staff & Instructor Management — Completed (Backend & Frontend)
* **Multi-Branch Assignments:** Added `InstructorAssignment` (`InstructorAssignments` table via migration `20261203042821_AddInstructorAssignments`) so a `BranchInstructor` can be assigned to one or more branches, with multi-branch JWT `"branchId"` claims and `CallerScope.HasBranchAccess` enforcement.
* **Staff Management API:** Implemented `UsersController` (`GET`, `POST`, `PUT /{id}`, `PATCH /{id}/status`, `PATCH /{id}/reset-password`) and `UserService` restricted to `ChiefInstructor` / `Admin`, with BCrypt password hashing and self-deactivation protection.
* **Seeded Chief Instructor:** Added `Hanshi Shaju Paul` (`hanshi.shaju@senseidesk.local`) as a seeded `ChiefInstructor` account in `DbSeeder`.
* **Frontend Staff UI & Branding:** Implemented `StaffPage` (role/branch filters, `Show Inactive` toggle, Add/Edit modal with multi-branch checkboxes, Reset Password modal, status toggle), multi-branch selector in `StudentsPage` and `AttendancePage`, Dashboard Staff card, sidebar user card, and custom Sumi-e & Brass SVG favicon (`public/favicon.svg`).
* **Pending in Slice 2.5:** xUnit tests for `UserService`.

### Slice 3: Belt Ranks, Eligibility Engine, Digital Grading & PDF Certificates — Completed (Backend & Frontend)
* **Entities & Migration:** Added `Student.LastBeltPromotionDate`, `BeltExam`, and `BeltGradingResult` (with unique `(BeltExamId, StudentId)` and `CertificateNumber` indexes) via migration `20261204011932_AddBeltGrading` applied to `senseidesk_dev`.
* **Belt Ranks & Syllabus API:** Implemented `BeltRanksController` (`GET /api/belt-ranks`, `PUT /api/belt-ranks/{id}` for `ChiefInstructor`/`Admin`) to manage the 12-step SIMAA grading thresholds (`0/0`, `4m/12c`, `12m/40c`, `24m/80c`) and `SyllabusMarkdown`.
* **Eligibility Engine:** Implemented `GET /api/grading/eligibility` (`BeltGradingService`) counting `Present` + `Late` attendance and completed months since `LastBeltPromotionDate ?? JoinedDate`, with strict branch isolation.
* **Exam Sessions, Auto-Promotion & Delete:** Implemented `GET/POST/DELETE /api/grading/exams`, `GET /api/grading/exams/{examId}/results`, `POST /api/grading/exams/{examId}/evaluate` (auto-promoting passing students with serialized `SIMAA-{Year}-{Seq:D4}` certificate numbers), and `DELETE /api/grading/results/{resultId}` (reverting promoted belt ranks when deleted).
* **QuestPDF Certificates:** Configured QuestPDF Community license and implemented `GET /api/grading/results/{resultId}/certificate` (`PromotionCertificateDocument`) overlaying student details onto the official SIMAA Certificate of Merit template (`Assets/Certificates/blank.jpg`).
* **Frontend Belt Grading (Slice 3B):** Implemented `BeltGradingPage` (`/grading`) with a responsive 2×2 mobile tab grid (**Eligibility Tracker**, **Exam Sessions & Grading** with Create Exam, Digital Grading Sheet, PDF download, and Exam/Result delete modals, **Belt Ranks & Syllabus** viewer/editor, and **Fee Calculator** via `BeltFeeCalculator.jsx` calculating school-retained vs Chief Instructor payable amounts across the 8 Kyu belts) plus Dashboard navigation.
* **Pending in Slice 3:** xUnit tests for `BeltGradingService`.

### Slice 4: Fee Management, Payment Recording & SIMAA Receipts — Completed (Backend & Frontend)
* **Entities & Migration:** Added `FeeRecord` (`FeeTypes`: `Monthly`, `Admission`, `BeltExam`, `Tournament`, `Other`; `FeeStatuses`: `Pending`, `Paid`, `Overdue`; `PaymentMethods`: `Cash`, `UPI`; unique composite index on `(StudentId, BillingMonth)` for monthly tuition) and `Branch.DefaultMonthlyFee` via migration `20261206063001_AddFeeRecords` applied to `senseidesk_dev`.
* **Caller Scope Service:** Extracted `ICallerScopeService` / `CallerScopeService` to resolve branch assignments from both JWT claims and live `InstructorAssignments` in the database so newly assigned branches take effect immediately.
* **Monthly Fee Generator & CRUD:** Implemented `FeesController` (`GET /api/fees`, `GET /api/fees/summary`, `POST /api/fees/generate-monthly` with optional branch filter, `POST /api/fees`, `PUT /api/fees/{id}`, `PATCH /api/fees/{id}/pay` transactional payment recording with `SIMAA-RCP-{Year}-{Seq:D4}` receipt numbers, and `DELETE /api/fees/{id}`).
* **Official SIMAA Receipt (PDF & PNG):** Implemented `FeeReceiptDocument` (QuestPDF) and `NumberToWordsConverter.ToIndianRupeesWords` matching the official SIMAA receipt layout with `Assets/simaa_logo.jpg`, serving both PDF and 300-DPI PNG via `GET /api/fees/{id}/receipt?format=pdf|png`.
* **Frontend Fee Ledger (`FeesPage`):** Implemented `/fees` with KPI summary cards, previous-month default filter, branch/type/status/search filters, Generate Monthly Fees modal (per-branch or all accessible branches), Add Custom Fee modal (including Admission & BeltExam), Edit modal, Mark Paid modal (`Cash` / `UPI`), Delete confirmation, payment method badges on paid rows, and one-click PDF & PNG receipt downloads.
* **Pending in Slice 4:** xUnit tests for `FeeService` and `NumberToWordsConverter`.

### Slice 5: Tournament Engine, WKF Kata/Kumite Scoring & SignalR Live Sync — Completed (Backend & Frontend)
* **Entities & Migration:** Added `Tournament`, `TournamentDivision`, `TournamentEntry` (supporting both enrolled SIMAA students and guest competitors), `KataPerformance`, and `KumiteMatch` (supporting division brackets and standalone Quick Kumite) via migration `20261209035724_AddTournamentsAndScoring` applied to `senseidesk_dev`.
* **Pure WKF Scoring Engine:** Implemented `IWkfScoringService` / `WkfScoringService` for 5-judge Kata scoring (`5.0–10.0`, drop min/max, sum middle 3, tie-breaker ranking by `FinalScore → DroppedLow → DroppedHigh`) and Kumite rules (`Ippon +3`, `WazaAri +2`, `Yuko +1`, `Undo -1` floor 0, exclusive `Senshu` toggle, `0–5` penalties with Hansoku DQ at 5, 8-point `MercyRuleTriggered`, `Finish`, `TimerReset`, and `ResetAll`).
* **SignalR Hub & API:** Mapped `TournamentHub` at `/hubs/tournament` (`JoinMatchGroup`, `LeaveMatchGroup`, `JoinDivisionGroup`, `LeaveDivisionGroup`, broadcasting `KumiteStateUpdated` and `KataLeaderboardUpdated`) with Vite `/hubs` WebSocket proxy (`ws: true`). Restricted tournament/scoring mutations strictly to `ChiefInstructor` and `Judge`, while allowing authenticated read-only access to divisions/leaderboards and `[AllowAnonymous]` access to `GET /api/kumite/{matchId}` for projector displays.
* **Tournament Hub & Dual-Mode Scoreboards (Slice 5B):**
  * Implemented `TournamentsPage` (`/tournaments`, plus Dashboard card and sidebar link) with Quick Launch Bar (**Quick Kumite Match** & **Quick Kata Calculator**), full CRUD (create/edit/delete) for tournaments, divisions, and entries, single-elimination Round 1 bracket generation with byes, and view-only gating for non-editor roles.
  * Implemented `KumiteScoreboardPage` (`/tournaments/kumite/:matchId`, `/tournaments/live/:matchId`, and public standalone `/scoreboard/kumite`) in a Pitch Black AMOLED (`#000000`) & `Barlow Condensed` broadcast layout with interactive Fullscreen + TV Mode toggle, auto-finish on timeout, and Web Audio *Atoshi Baraku* (15s) & end-of-bout buzzer alerts.
  * Implemented `KataScoreboardPage` (`/tournaments/kata/:divisionId` and public standalone `/scoreboard/kata`) with a 5-judge mobile row, two-digit auto-decimal UX (`75 → 7.5`, `100 → 10.0`), Technical (70%) / Athletic (30%) split, SVG progress ring, automatic full-screen score stage on 5th entry, and live SignalR Division Leaderboard, plus quick public links on `LoginPage` and Back navigation buttons.
* **Pending in Slice 5:** xUnit tests for `WkfScoringService` and `TournamentService`.

### Slice 6: Parent/Student Portal, Academy Notice Board & PWA — Completed (Backend & Frontend)
* **Entities & Migration:** Added nullable `User.StudentId` FK (with unique filtered index `"StudentId" IS NOT NULL`) and `Notice` (`General`, `Exam`, `Tournament`, `Holiday`; nullable `BranchId` for Academy-Wide vs branch-scoped; `IsPinned`) via migration `20261210032919_AddStudentPortalAndNotices` applied to `senseidesk_dev`.
* **Portal Account Provisioning & JWT Claims:** Updated `AuthService` to emit `studentId` and linked `branchId` claims for `Student` logins; added `POST` & `PUT /api/students/{id}/portal-account` (`StudentsPage` **Portal** / **Edit Login** modal) and exposed `HasPortalAccount` / `PortalEmail` in `StudentDto`.
* **Self-Service Portal & Ownership Security:** Implemented `PortalController` (`GET /api/portal/dashboard`) resolving the student strictly from JWT `studentId`, and enabled `Student` ownership-checked downloads (`CallerScope.HasStudentAccess`) on `GET /api/students/{id}/qr`, `GET /api/fees/{id}/receipt`, and `GET /api/grading/results/{resultId}/certificate` (`403 Forbidden` on other students' records).
* **Frontend Portal, Notices, Alerts & PWA (Slice 6B):**
  * Implemented `StudentPortalPage` (`/portal`) with simplified student navigation (`My Portal`, `Notices`) and 4 tabs (**Overview & Dojo ID** with progress bars & `DojoIdCardModal`, **Belt Syllabus** with `react-markdown` + `remark-gfm` tables, **Attendance History**, and **Fees & Certificates**).
  * Implemented `NoticesPage` (`/notices`) and Staff Dashboard **Academy Notice Board** widget with dynamic auto-clearing student alerts (**Consecutive Absences**, **Overdue/Pending Fees**, **Belt Grading Eligibility**).
  * Added **PWA Home Screen installation** (`manifest.webmanifest`, `pwa-192.png`, `pwa-512.png`, `sw.js`) and in-app Chrome browser notifications (`browserNotifications.js`).
* **Slice 6.5: ₹0 WhatsApp (`wa.me`) Deep Links & Notification Audit Log — Completed:**
  * Added `NotificationLog` entity & migration (`20261211031246_AddNotificationLogs`) and `NotificationsController` (`POST /api/notifications/log`, `GET /api/notifications/logs`) with strict branch isolation.
  * Added `src/utils/whatsapp.js` (Indian phone normalization + SIMAA templates) and one-tap **WhatsApp** / **Remind** buttons in `AttendancePage` (Absentee Alerts), `FeesPage` (`FeeReminder` / `FeeReceipt`), and `StudentsPage` (Custom), plus the **Notification Log** tab in `NoticesPage`.
* **Slice 6.6: Automated Email Reminders, VAPID Web Push & Daily Background Worker — Completed:**
  * Installed `MailKit` and `WebPush` (1.0.13); added `PushSubscriptionRecord`, `Channel` (`WhatsApp`, `Email`, `WebPush`), and `Status` (`Sent`, `Failed`) via migration `20261211034407_AddPushSubscriptionsAndNotificationStatus`.
  * Implemented `SmtpEmailService` (with safe dev console fallback when disabled), `WebPushService` (VAPID key management + `410 Gone` cleanup + Notice broadcast on `POST /api/notices`), `ReminderDispatcher` (overdue/due-soon fees and 3+ consecutive absences with 7-day cooldown), and `DailyReminderBackgroundService` scheduled daily at **09:00 AM IST**.
  * Added `sw.js` push/click handlers, `src/utils/webPush.js` (with stale VAPID key re-subscription), **Enable Push Notifications** toggle in `StudentPortalPage`, app-wide sync & 30s background polling in `Layout.jsx`, and **Run Auto-Reminders Now** + Channel filter in `NoticesPage`.
* **Pre-Demo Security & Robustness Hardening — Completed:**
  * Synced soft-deleted student status (`IsActive`) to linked portal `User` logins and enforced immediate JWT revocation (`JwtBearerEvents.OnTokenValidated`) plus notice push filtering.
  * Standardized `axios.js` / `.env.example` on `/api`, skipped `401` redirects on public scoreboard/projector routes, locked `/tournaments/live/:matchId` read-only even when logged in, added `AdjustSeconds` for live Kumite `-1/+1` timer tweaks, added SignalR reconnect handlers + auto-submit timer cleanup on `KataScoreboardPage`, added `extractApiError` for `Blob` downloads, hardened `sw.js`, and guarded `tel:` links.
  * Filtered `ReminderDispatcher` cooldowns by `Status == Sent` per `(StudentId, Channel)` with per-student saves, rejected duplicate `StudentId`s in bulk attendance, protected `Live`/`Completed` tournament brackets from regeneration (`409 Conflict`), preserved custom 12-step belt thresholds on restart, enforced explicit `StartTls` warnings on port 587, broadened `.gitignore` to `**/appsettings.*.json`, and switched receipt/certificate assets to lightweight `.jpg` files.
* **Slice 6.7: Student-to-Instructor Suggestions & Feedback Box — Completed:**
  * Added `StudentSuggestion` entity & migration (`20261228021723_AddStudentSuggestions`) and `SuggestionsController` (`POST /api/suggestions`, `GET /api/suggestions/mine`, `GET /api/suggestions`, `PATCH /api/suggestions/{id}/respond`) with strict branch isolation and best-effort Web Push reply notifications.
  * Added **Suggestions** tabs in `StudentPortalPage` and `NoticesPage` (with Open count pill, status/category/branch filters, and inline reply panel).
* **Post-Demo Security & Audit Hardening (Pass A/B + Slice 1 & 2) — Completed:**
  * Added `User.TokenVersion` (`20261228022613_AddUserTokenVersion`), live JWT role/version revocation in `OnTokenValidated`, `CallerScopeService` caching & orphaned `Student` guard, `Seed:AdminPassword` requirement (removed hardcoded literal fallback; secondary admin seeded only on initial bootstrap; `UserSecretsId` configured), startup `Jwt:Key` validation, IP rate limiting (`10/min`) + per-email login throttling (`10` failures / `15m`), advisory-locked sequential IDs, `23505` → `409 Conflict` mapping, SMTP timeout/prod safety, Web Push SSRF/hijack guards, and removed hardcoded `"Admin"` role strings.
  * Slice 2 audit: IST (`UTC+05:30`) date handling & required `date` on `DELETE /api/attendance`, future/default date & `Entries` cap (`500`) checks, preserved transferred students' historical attendance records, 180-day absentee alert bound, nullable `UpdateStudentDto.JoinedDate`, synced student `FullName`/`ParentPhone`/`BranchId` to portal `User`, bumped `TokenVersion` on deactivation, raised portal password min length to `8` (API + UI), validated `MedicalNotes`/`PhotoUrl`, protected student portal accounts from `/api/users`, and prevented demoting the last active `ChiefInstructor`.
  * Slice 3 audit (`20270101011440_Slice3GradingFeesHardening`): added shared `IstClock` helper, `FeeRecord` `xmin` optimistic concurrency (`DbUpdateConcurrencyException` → `409`), fee `Remarks` cap (`300`), `JoinedDate` cutoff on monthly fee generation, exact paise receipt formatting, missing-asset warning/exception guards, per-student advisory locks on grading, immutable certified results, `FromBeltRankId` refresh, exam date & sequential-rank/eligibility guards with `ChiefInstructor` `OverrideReason`, exact `PreviousBeltPromotionDate` revert (latest-only), cross-branch `DeleteExamAsync` check, persistent monotonic `NumberCounters` for non-reusable certificate numbers, and month-end `ComputeCompletedMonths` fix.
  * Slice 4 audit: WKF match lifecycle (`Senshu`/`Penalty` → `Live`, `TimerReset` preserves started bouts), automatic mercy-rule completion (`|Aka - Ao| >= 8`), `UndoPenalty` & `ResolveHantei` actions, explicit winner validation, Kata `0.1` increment check, timer clamp `0..DurationSeconds` & auto-stop at `0`, `xmin` concurrency tokens on `KumiteMatch`/`KataPerformance`, per-division advisory locks, delete & completed-tournament `409` guards, `.AsSplitQuery()`, entry name sync & Kata re-rank on delete, DTO `[Range]` validation, audit warning logs, default-off & branch-scoped division PII, live-only anonymous `GET /api/kumite/{matchId}` & `TournamentHub` (10-group cap + existence/live checks), and frontend stale SignalR payload guards.
* **Pending in Slice 6:** xUnit tests for `PortalService` and `NoticeService`.

---

## Implemented API Endpoints (Slices 1–6)

| Method | Route | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Public | Authenticates user credentials and returns a JWT access token and profile. |
| `GET` | `/api/auth/me` | Authenticated | Returns the profile of the currently authenticated user. |
| `GET` | `/api/belts` | Authenticated | Lists seeded belt ranks ordered by `OrderIndex`. |
| `GET` | `/api/branches` | `ChiefInstructor`, `Admin` | Lists branches (supports `?includeInactive=true`). |
| `GET` | `/api/branches/{id}` | `ChiefInstructor`, `Admin` | Retrieves a single branch by ID. |
| `POST` | `/api/branches` | `ChiefInstructor`, `Admin` | Creates a new branch. |
| `PUT` | `/api/branches/{id}` | `ChiefInstructor`, `Admin` | Updates branch details and active status. |
| `DELETE` | `/api/branches/{id}` | `ChiefInstructor`, `Admin` | Soft-deletes a branch (`IsActive = false`). |
| `GET` | `/api/students` | `ChiefInstructor`, `Admin`, `BranchInstructor` | Lists students (filterable by `branchId`, `beltRankId`, `search`, `isActive`; branch-scoped). |
| `GET` | `/api/students/{id}` | `ChiefInstructor`, `Admin`, `BranchInstructor` | Retrieves a single student by ID (branch-scoped). |
| `GET` | `/api/students/{id}/qr` | `ChiefInstructor`, `Admin`, `BranchInstructor`, `Student` (own) | Returns a PNG QR code encoding the student's `DojoIdCode`. |
| `POST` | `/api/students` | `ChiefInstructor`, `Admin`, `BranchInstructor` | Enrolls a student and auto-generates `DojoIdCode`. |
| `PUT` | `/api/students/{id}` | `ChiefInstructor`, `Admin`, `BranchInstructor` | Updates student profile details (branch-scoped). |
| `PATCH` | `/api/students/{id}/status` | `ChiefInstructor`, `Admin`, `BranchInstructor` | Soft-deactivates or reactivates a student. |
| `POST` | `/api/students/{id}/portal-account` | `ChiefInstructor`, `Admin`, `BranchInstructor` | Creates a `Student` portal login linked to the student record. |
| `PUT` | `/api/students/{id}/portal-account` | `ChiefInstructor`, `Admin`, `BranchInstructor` | Updates a student's portal login email and optionally resets password. |
| `GET` | `/api/attendance` | `ChiefInstructor`, `Admin`, `BranchInstructor` | Returns active branch students and their status for a given date. |
| `POST` | `/api/attendance/bulk` | `ChiefInstructor`, `Admin`, `BranchInstructor` | Upserts daily attendance statuses (`Present`, `Absent`, `Late`) in a transaction. |
| `GET` | `/api/attendance/absentee-alerts` | `ChiefInstructor`, `Admin`, `BranchInstructor` | Lists active students with `>= threshold` consecutive absences and parent phone numbers. |
| `GET` | `/api/users` | `ChiefInstructor`, `Admin` | Lists staff accounts (filterable by `role`, `branchId`, `includeInactive`). |
| `POST` | `/api/users` | `ChiefInstructor`, `Admin` | Creates a `ChiefInstructor`, `BranchInstructor`, or `Judge` account with multi-branch assignments. |
| `PUT` | `/api/users/{id}` | `ChiefInstructor`, `Admin` | Updates staff profile, role, and assigned branches. |
| `PATCH` | `/api/users/{id}/status` | `ChiefInstructor`, `Admin` | Activates or deactivates a staff account (blocks self-deactivation). |
| `PATCH` | `/api/users/{id}/reset-password` | `ChiefInstructor`, `Admin` | Sets a new temporary BCrypt-hashed password for a staff account. |
| `GET` | `/api/belt-ranks` | Authenticated | Lists all 12 belt ranks with grading requirements and syllabus. |
| `PUT` | `/api/belt-ranks/{id}` | `ChiefInstructor`, `Admin` | Updates `MinClassesRequired`, `MinMonthsRequired`, and `SyllabusMarkdown`. |
| `GET` | `/api/grading/eligibility` | `ChiefInstructor`, `Admin`, `BranchInstructor` | Computes student belt exam eligibility (branch-scoped). |
| `GET` | `/api/grading/exams` | `ChiefInstructor`, `Admin`, `BranchInstructor` | Lists scheduled/completed belt grading exam sessions. |
| `POST` | `/api/grading/exams` | `ChiefInstructor`, `Admin`, `BranchInstructor` | Creates a new belt grading exam session. |
| `GET` | `/api/grading/exams/{examId}/results` | `ChiefInstructor`, `Admin`, `BranchInstructor` | Lists evaluated student results for an exam. |
| `POST` | `/api/grading/exams/{examId}/evaluate` | `ChiefInstructor`, `Admin`, `BranchInstructor` | Upserts Kihon/Kata/Kumite/Fitness scores and auto-promotes on pass. |
| `GET` | `/api/grading/results/{resultId}/certificate` | `ChiefInstructor`, `Admin`, `BranchInstructor`, `Student` (own) | Downloads the QuestPDF A4 landscape SIMAA promotion certificate. |
| `DELETE` | `/api/grading/exams/{examId}` | `ChiefInstructor`, `Admin`, `BranchInstructor` | Deletes an exam, its results/certificates, and reverts promotions. |
| `DELETE` | `/api/grading/results/{resultId}` | `ChiefInstructor`, `Admin`, `BranchInstructor` | Deletes a grading result/certificate and reverts promotion if passed. |
| `GET` | `/api/fees` | `ChiefInstructor`, `Admin`, `BranchInstructor` | Lists fee records (filterable by `branchId`, `billingMonth`, `feeType`, `status`, `search`; branch-scoped). |
| `GET` | `/api/fees/summary` | `ChiefInstructor`, `Admin`, `BranchInstructor` | Returns collected, pending, and overdue totals and counts (branch-scoped). |
| `POST` | `/api/fees/generate-monthly` | `ChiefInstructor`, `Admin`, `BranchInstructor` | Generates monthly tuition invoices for active students (optionally scoped to a branch). |
| `POST` | `/api/fees` | `ChiefInstructor`, `Admin`, `BranchInstructor` | Creates a custom fee record (`Monthly`, `Admission`, `BeltExam`, `Tournament`, `Other`). |
| `PUT` | `/api/fees/{id}` | `ChiefInstructor`, `Admin`, `BranchInstructor` | Updates amount, due date, or remarks on an unpaid fee record. |
| `PATCH` | `/api/fees/{id}/pay` | `ChiefInstructor`, `Admin`, `BranchInstructor` | Marks a fee as `Paid` (`Cash` or `UPI`) in a transaction and issues a receipt number. |
| `GET` | `/api/fees/{id}/receipt` | `ChiefInstructor`, `Admin`, `BranchInstructor`, `Student` (own) | Downloads the SIMAA receipt as PDF (`?format=pdf`) or 300-DPI PNG (`?format=png`). |
| `DELETE` | `/api/fees/{id}` | `ChiefInstructor`, `Admin`, `BranchInstructor` | Deletes a fee record (branch-scoped). |
| `GET` | `/api/tournaments` | Authenticated | Lists all tournaments ordered by date. |
| `GET` | `/api/tournaments/{id}` | Authenticated | Retrieves tournament details and division summaries. |
| `POST` | `/api/tournaments` | `ChiefInstructor`, `Judge` | Creates a new tournament. |
| `PUT` | `/api/tournaments/{id}` | `ChiefInstructor`, `Judge` | Updates tournament details and status (`Draft`, `Live`, `Completed`). |
| `DELETE` | `/api/tournaments/{id}` | `ChiefInstructor`, `Judge` | Deletes a tournament and cascades to its divisions, entries, and matches. |
| `POST` | `/api/tournaments/{id}/divisions` | `ChiefInstructor`, `Judge` | Adds a Kata or Kumite division to a tournament. |
| `GET` | `/api/divisions/{divisionId}` | Authenticated | Retrieves division details, entries, Kata performances, and Kumite matches. |
| `PUT` | `/api/divisions/{divisionId}` | `ChiefInstructor`, `Judge` | Updates a division's details and bounds. |
| `DELETE` | `/api/divisions/{divisionId}` | `ChiefInstructor`, `Judge` | Deletes a division and its entries/matches. |
| `POST` | `/api/divisions/{divisionId}/entries` | `ChiefInstructor`, `Judge` | Registers an enrolled SIMAA student or a guest competitor into a division. |
| `PUT` | `/api/entries/{entryId}` | `ChiefInstructor`, `Judge` | Updates a competitor entry's details or seed number. |
| `DELETE` | `/api/entries/{entryId}` | `ChiefInstructor`, `Judge` | Removes a competitor entry from a division. |
| `POST` | `/api/divisions/{divisionId}/generate-bracket` | `ChiefInstructor`, `Judge` | Generates Round 1 Kumite matches (with byes) or Kata lineup. |
| `POST` | `/api/tournaments/quick-kumite` | `ChiefInstructor`, `Judge` | Creates a standalone ad-hoc Kumite match for instant live scoring. |
| `POST` | `/api/kata/{performanceId}/score` | `ChiefInstructor`, `Judge` | Computes 5-judge WKF Kata score, updates ranking, and broadcasts `KataLeaderboardUpdated`. |
| `GET` | `/api/kumite/{matchId}` | Public (`[AllowAnonymous]`) | Retrieves live Kumite match state for controllers and projector displays. |
| `POST` | `/api/kumite/{matchId}/action` | `ChiefInstructor`, `Judge` | Persists Kumite action (`Score`, `Senshu`, `Penalty`, `Timer*`, `Finish`, `ResetAll`) and broadcasts `KumiteStateUpdated`. |
| `GET` | `/api/portal/dashboard` | `Student` | Returns the student's profile, next-belt eligibility, syllabus, attendance, fees, and passed certificates. |
| `GET` | `/api/notices` | Authenticated | Lists Academy-Wide and branch-scoped notices (`IsPinned DESC, CreatedAt DESC`). |
| `POST` | `/api/notices` | `ChiefInstructor`, `Admin`, `BranchInstructor` | Publishes an Academy-Wide (`ChiefInstructor`/`Admin`) or branch-scoped notice and broadcasts Web Push notifications. |
| `DELETE` | `/api/notices/{id}` | `ChiefInstructor`, `Admin`, `BranchInstructor` | Deletes a notice (branch-scoped for `BranchInstructor`). |
| `POST` | `/api/notifications/log` | `ChiefInstructor`, `BranchInstructor` | Logs a WhatsApp or manual notification dispatch (branch-scoped). |
| `GET` | `/api/notifications/logs` | `ChiefInstructor`, `BranchInstructor` | Lists recent notification logs (filterable by `branchId`, `studentId`, `category`, `channel`). |
| `GET` | `/api/notifications/vapid-public-key` | Authenticated | Returns the active VAPID public key for browser Web Push registration. |
| `POST` | `/api/notifications/push/subscribe` | Authenticated | Saves or updates the current user's browser Web Push subscription. |
| `POST` | `/api/notifications/push/unsubscribe` | Authenticated | Removes a browser Web Push subscription for the current user. |
| `POST` | `/api/notifications/run-reminders` | `ChiefInstructor`, `Admin` | Immediately runs the automated Email + Web Push fee/absentee reminder scan. |

---

## Local Development Setup

### Prerequisites
* .NET 10 SDK
* Node.js 24 LTS & npm
* PostgreSQL

### Backend
1. Configure `ConnectionStrings:DefaultConnection` and `Jwt:Key` in `backend/SenseiDesk.API/appsettings.Development.json` (or via User Secrets / environment variables).
2. Apply EF Core migrations:
   ```powershell
   dotnet ef database update --project backend/SenseiDesk.API/SenseiDesk.API.csproj
   ```
3. Run the API:
   ```powershell
   dotnet run --project backend/SenseiDesk.API/SenseiDesk.API.csproj
   ```
4. On first startup against an empty database, `DbSeeder` creates the 12 default belt ranks and the initial Chief Instructor account using `Seed:AdminEmail` (default `admin@senseidesk.local`) and `Seed:AdminPassword` from User Secrets / environment variables (required in non-Development environments; no hardcoded password fallback).

### Frontend
```powershell
cd frontend
copy .env.example .env
npm install
npm run dev
```

