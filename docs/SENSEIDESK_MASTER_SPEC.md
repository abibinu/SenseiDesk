# SenseiDesk – Karate School & Tournament System
**Master Architecture, Module Specification & Academic Compliance Context (AI Agent Context File)**

> **CRITICAL INSTRUCTIONS FOR AI CODING AGENTS (e.g., Antigravity, Cursor, Copilot):**
> 1. **Single Source of Truth:** Always adhere strictly to the locked tech stack, RBAC boundaries, domain rules (belt progression, WKF Kata/Kumite scoring), and mobile-first UI guidelines defined here.
> 2. **Exact Title Lock-In:** The official university-registered title is **`SenseiDesk – Karate School & Tournament System`**. Do not alter, abbreviate, or invent alternate project names in UI headers, PDF templates, metadata, or documentation.
> 3. **Code Ownership & Explainability (Mandatory):** This is an individual MCA CP 402 Main Project where the student must demonstrate full involvement and understanding of every phase, including coding. Write clean, idiomatic, well-commented, and modular code. Avoid unnecessary abstractions, magic frameworks, or opaque boilerplate so the developer can easily review, modify, and explain every file during reviews and viva.

---

## 1. Project Overview, Governance & Tech Stack

* **Official Project Title:** SenseiDesk – Karate School & Tournament System *(Locked)*
* **Developer:** Abi Binu (Individual Project — MCA CP 402 Main Project, Batch 2025–2027)
* **Nature & Cost:** Original, genuine, unpaid custom software built at ₹0 cost for the karate academy.
* **Timeline:** November 18, 2026 – Last Week of March 2027
* **Goal:** Replace paper registers, manual fee notebooks, and physical tournament score sheets with a responsive, mobile-first web portal for a multi-branch karate academy (Main Dojo + satellite branches such as Prakkanam).

### Locked Technology Stack
* **Backend:** ASP.NET Core Web API (.NET 8/9), Entity Framework Core (Code-First Migrations)
* **Real-Time Engine:** ASP.NET Core SignalR (live Kata/Kumite scoreboards and TV/projector sync)
* **Database:** PostgreSQL (via `Npgsql.EntityFrameworkCore.PostgreSQL`)
* **Frontend:** React (Vite + TypeScript), Tailwind CSS, `@microsoft/signalr`
* **PDF Generation:** QuestPDF (Fee receipts, Belt promotion certificates, Student ID cards)
* **QR Code Generation:** QRCoder (Student Dojo ID cards)
* **Background Jobs:** ASP.NET Core `IHostedService` / `BackgroundService` (Monthly fee generation, absentee alerts)
* **Authentication:** ASP.NET Core Identity + JWT Bearer Authentication
* **Testing Frameworks:** xUnit + Moq (Backend UT/IT), Vitest / Playwright or manual structured UAT checklists (Frontend/System)
* **Deployment Target (₹0 Tier):** Vercel (React) + Render via Docker (ASP.NET Core API) + Neon/Supabase (PostgreSQL)

---

## 2. User Roles & Access Control (RBAC)

Strict role-based and branch-scoped authorization must be enforced at the API level:

| Role | Scope & Permissions |
| :--- | :--- |
| **ChiefInstructor (SuperAdmin)** | Full access across all branches. Manages branches, instructors, belt syllabi, fee structures, digital signatures, tournaments, audit logs, and academy-wide announcements. |
| **BranchInstructor** | Scoped **strictly** to assigned branch(es)/classes. Can mark daily attendance, view branch student profiles, enter grading marks (if assigned as examiner), and record branch fee payments. |
| **Judge / Scorekeeper** | Scoped to active tournament rings/matches. Can submit Kata scores or operate the Kumite live match controller. (Can be a dedicated temporary tournament login or an elevated Instructor role). |
| **Student / Parent** | Read-only access scoped strictly to their own (or linked children's) profile, attendance history, downloadable fee receipts, belt syllabus, tournament schedules, and notice board. |

---

## 3. Module-by-Module Breakdown

### Module 0: Authentication, Authorization & Core Setup
**Purpose:** Secure multi-role access and foundational infrastructure.

* **Core Features:**
  * Email/Phone + Password login returning JWT Access Token + Refresh Token.
  * Role-based route guards in React and `[Authorize(Roles = "...")]` + custom Branch-Scope Authorization Handlers in ASP.NET Core.
  * Seed data script for initial `ChiefInstructor` account, default 12-step Belt Rank order, and sample branches (Main Dojo, Prakkanam).
* **Frontend Views:**
  * Login Page (responsive, clean branding with exact locked title).
  * Role-aware Dashboard Layout (Sidebar for desktop, bottom navigation bar for mobile instructors/parents).

---

### Module 1: Branch & Class Management
**Purpose:** Manage the main dojo, satellite branches, class schedules, and instructor assignments.

* **Key Entities:**
  * `Branch`: `Id`, `Name` (e.g., Main Dojo, Prakkanam), `Address`, `ContactPhone`, `IsActive`.
  * `ClassBatch`: `Id`, `BranchId`, `Name` (e.g., Kids Evening, Seniors Morning), `DaysOfWeek`, `StartTime`, `EndTime`.
  * `InstructorAssignment`: `UserId`, `BranchId`, `ClassBatchId` (nullable if assigned to whole branch).
* **Business Rules:**
  * Deleting a branch with active students must be prevented (use soft delete / `IsActive = false`).
  * A `BranchInstructor` querying students or attendance must automatically be filtered by their assigned `BranchId` at the backend service layer.
* **API Endpoints:**
  * `GET/POST/PUT/DELETE /api/branches`
  * `GET/POST/PUT /api/branches/{branchId}/classes`
  * `POST /api/instructors/assign`
* **Frontend Views:**
  * Branch Directory & Class Schedule Manager (Chief Instructor).
  * Instructor Management & Branch Assignment Panel.

---

### Module 2: Student Records, Digital ID & Attendance
**Purpose:** Digitize student profiles, generate scannable Dojo ID cards, enable 1-tap attendance on mobile, and detect drop-off risks via absentee alerts.

* **Key Entities:**
  * `Student`: `Id`, `DojoIdNumber` (unique auto-generated, e.g., `SD-2026-0001`), `BranchId`, `ClassBatchId`, `FullName`, `PhotoUrl`, `DateOfBirth`, `Gender`, `WeightKg`, `CurrentBeltId`, `LastGradingDate`, `ParentName`, `ParentPhone`, `EmergencyContact`, `MedicalNotes`, `JoinDate`, `IsActive`, `ParentUserId`.
  * `AttendanceRecord`: `Id`, `StudentId`, `ClassBatchId`, `Date`, `Status` (`Present`, `Absent`, `Excused`), `MarkedByUserId`, `Timestamp`.
* **Business Rules:**
  * **Unique Dojo ID:** Auto-generated upon registration. Encoded into a QR code for quick attendance check-in and tournament verification.
  * **One-Tap Attendance:** Default all active students in a class batch to `Present` (or `Unmarked`) so the instructor only taps exceptions, or taps once per student, then hits "Save Attendance". Prevent duplicate attendance records for the same `(StudentId, ClassBatchId, Date)` via a unique composite index.
  * **Absentee Alerts:** Automatically flag students who have missed $N$ consecutive classes (default $N = 3$, configurable by Chief Instructor). Display flagged students on the Instructor and Chief Instructor dashboards with a quick "Call/WhatsApp Parent" action link.
* **API Endpoints:**
  * `GET/POST/PUT /api/students` (with search, branch, and belt filters)
  * `GET /api/students/{id}/id-card` (returns QuestPDF ID card with QRCoder QR image)
  * `GET /api/attendance?batchId={id}&date={yyyy-mm-dd}`
  * `POST /api/attendance/bulk` (one-tap batch save)
  * `POST /api/attendance/qr-checkin` (scans `DojoIdNumber` to mark present)
  * `GET /api/attendance/absentee-alerts`
* **Frontend Views:**
  * Student Roster & Profile Detail Page (with photo, medical alerts badge, and ID Card PDF download).
  * **Mobile-First Attendance Sheet:** Large touch targets (`min-h-12`), quick toggle buttons (`P` / `A`), optional QR camera scanner toggle.
  * Absentee Follow-up Widget on Dashboard.

---

### Module 3: Belt Grading (Kyu & Dan Exams)
**Purpose:** Track custom belt progression, automate exam eligibility, digitize examiner scoring, and generate official promotion certificates.

* **Custom Belt Order (Seeded Default):**
  1. `White` (Order: 1)
  2. `Yellow` (Order: 2)
  3. `Orange` (Order: 3)
  4. `Green` (Order: 4)
  5. `Blue` (Order: 5)
  6. `Purple` (Order: 6)
  7. `Brown III` (Order: 7)
  8. `Brown II` (Order: 8)
  9. `Brown I` (Order: 9)
  10. `Black` (Order: 10)
  11. `Black 1st Dan` (Order: 11)
  12. `Black 2nd Dan` (Order: 12, with support for higher Dan degrees)
* **Key Entities:**
  * `BeltRank`: `Id`, `Name`, `OrderIndex`, `MinClassesRequired`, `MinMonthsRequired`, `SyllabusMarkdown`, `ColorHex`.
  * `GradingExam`: `Id`, `Title`, `ExamDate`, `BranchId` (nullable if academy-wide), `Status` (`Scheduled`, `InProgress`, `Completed`).
  * `GradingCandidate`: `Id`, `ExamId`, `StudentId`, `TargetBeltId`, `KihonScore`, `KataScore`, `KumiteScore`, `FitnessScore`, `TotalScore`, `Passed` (bool), `ExaminerRemarks`, `CertificateSerialNumber`, `PromotedAt`.
* **Business Rules:**
  * **Automatic Eligibility:** A student is eligible for `NextBelt` if:
    * Classes attended since `LastGradingDate` (or `JoinDate`) $\ge$ `NextBelt.MinClassesRequired`, **AND**
    * Months elapsed since `LastGradingDate` (or `JoinDate`) $\ge$ `NextBelt.MinMonthsRequired`.
    * Chief Instructor can manually override eligibility if needed.
  * **Digital Grading Sheet:** Examiners input scores (e.g., out of 25 each, total 100, or configurable max marks) for **Kihon**, **Kata**, **Kumite**, and **Fitness**. System auto-calculates total and `Pass/Fail` based on passing threshold (e.g., $\ge 60\%$).
  * **Promotion & Certificate:** Finalizing an exam runs inside a database transaction that updates `Student.CurrentBeltId` and `Student.LastGradingDate` for all passing candidates and assigns a unique `CertificateSerialNumber` (e.g., `CERT-2026-0042`).
  * **Printable Certificates:** QuestPDF renders a landscape certificate featuring Student Name, New Belt Rank, Exam Date, Serial Number, Academy Logo, and Chief Instructor's uploaded digital signature image.
  * **Belt Test Fee Calculator:** Interactive per-belt settlement calculator (Yellow through Brown I) computing Chief Instructor payable (`baseFee + max(testFee - baseFee, 0) / 2`) vs school-retained totals.
* **API Endpoints:**
  * `GET /api/belts` & `PUT /api/belts/{id}` (edit requirements & syllabus)
  * `GET /api/grading/eligible-students`
  * `POST /api/grading/exams` & `POST /api/grading/exams/{id}/candidates`
  * `PUT /api/grading/candidates/{id}/scores`
  * `POST /api/grading/exams/{id}/finalize`
  * `GET /api/grading/candidates/{id}/certificate` (returns PDF)
* **Frontend Views:**
  * Exam Eligibility Queue (filterable by branch/belt, one-click "Add to Exam").
  * Tablet/Phone-Friendly Digital Grading Sheet (fast numeric/slider inputs for Kihon, Kata, Kumite, Fitness).
  * Exam Results & Bulk/Single Certificate Download Screen.
  * Belt Test Fee Calculator tab (responsive 2×2 mobile tab layout, editable base/belt fees and student counts, live school vs Chief Instructor split summary).

---

### Module 4: Fee Collection, Receipts & Gear Inventory
**Purpose:** Automate monthly tuition tracking, handle event fees, issue instant PDF receipts, and optionally track dojo uniform/gear stock.

* **Key Entities:**
  * `FeeInvoice`: `Id`, `ReceiptNumber` (unique, generated on payment), `StudentId`, `FeeType` (`MonthlyTuition`, `BeltExam`, `AnnualRenewal`, `Tournament`, `GearPurchase`), `BillingMonth` (nullable, e.g., `2026-11`), `Amount`, `DueDate`, `Status` (`Pending`, `Paid`, `Overdue`), `PaidAt`, `PaymentMethod` (`Cash`, `UPI`, `BankTransfer`), `CollectedByUserId`, `Notes`.
  * `GearItem` *(Optional Module)*: `Id`, `Name` (e.g., Karate Gi Size 3, Red Gloves, Yellow Belt), `Category`, `StockQuantity`, `UnitPrice`.
  * `GearIssueLog` *(Optional Module)*: `Id`, `GearItemId`, `StudentId`, `Quantity`, `IssuedAt`, `LinkedInvoiceId`.
* **Business Rules:**
  * **Monthly Fee Automation:** A background job runs on the 1st of every month (and can also be triggered manually by Admin) to generate `Pending` `MonthlyTuition` invoices for all active students who do not already have an invoice for that month.
  * **Overdue Transition:** Invoices past `DueDate` with status `Pending` automatically transition to `Overdue`.
  * **Instant PDF Receipt:** Marking an invoice as `Paid` runs in a transaction, locks the financial amount, generates a sequential `ReceiptNumber` (e.g., `RCP-202611-0015`), and enables instant QuestPDF receipt download.
* **API Endpoints:**
  * `GET /api/fees/invoices` (filters: `status`, `branchId`, `month`, `feeType`, `studentId`)
  * `POST /api/fees/generate-monthly`
  * `POST /api/fees/invoices` (for exam, tournament, or custom fees)
  * `POST /api/fees/invoices/{id}/pay`
  * `GET /api/fees/invoices/{id}/receipt` (returns PDF)
  * `GET/POST/PUT /api/inventory/gear` & `POST /api/inventory/issue`
* **Frontend Views:**
  * Fee Dashboard (Summary cards: Collected This Month, Pending, Overdue).
  * Fee Ledger Table with color-coded status badges (`Paid` green, `Pending` yellow, `Overdue` red) and 1-click "Mark Paid & Download Receipt".
  * Gear Stock & Issue Tracker (optional tab).

---

### Module 5: Tournament & Live Scoreboard Engine (Kata & Kumite)
**Purpose:** End-to-end tournament management featuring automated brackets, WKF-compliant Kata scoring, real-time Kumite match control, and a synchronized TV/projector spectator view powered by **SignalR**.

* **Key Entities:**
  * `Tournament`: `Id`, `Name`, `Date`, `Location`, `Status` (`Registration`, `Active`, `Completed`).
  * `TournamentCategory`: `Id`, `TournamentId`, `Name`, `Discipline` (`Kata`, `Kumite`), `Gender`, `MinAge`, `MaxAge`, `MinWeightKg`, `MaxWeightKg`, `MinBeltOrder`, `MaxBeltOrder`.
  * `TournamentEntry`: `Id`, `CategoryId`, `StudentId`, `SeedNumber`.
  * `Match`: `Id`, `CategoryId`, `RoundNumber`, `MatchNumber`, `RingName` (e.g., Tatami 1), `AkaStudentId` (Red), `AoStudentId` (Blue), `Status` (`Scheduled`, `Live`, `Completed`), `WinnerStudentId`, `MatchStateJson` (persisted snapshot of scores/penalties/timer).
  * `KataPerformance`: `Id`, `CategoryId`, `StudentId`, `RoundNumber`, `KataName`, `JudgeScoresJson` (array of 5 or 7 decimal scores `5.0`–`10.0`), `DroppedHigh`, `DroppedLow`, `FinalScore`, `TieBreakerScore`.

#### Business Rules: Automated Match Brackets
* Group registered students automatically into `TournamentCategory` buckets based on `Age` (calculated on tournament date), `WeightKg`, `Gender`, and `BeltRank.OrderIndex`.
* Generate single-elimination brackets (with automatic **Byes** when participant count is not a power of 2, i.e., $2^n$).
* Winning a match automatically advances `WinnerStudentId` to the next round's match slot (`Aka` or `Ao`).

#### Business Rules: Kata Score Calculator (WKF Style)
* Supports 5-judge or 7-judge panels. Each judge enters a score from `5.0` to `10.0` (in `0.1` or `0.2` increments) from their phone/tablet.
* **Calculation:** Sort scores ascending, drop the **1 highest** and **1 lowest** score (for 5 judges, sum middle 3; for 7 judges, sum middle 5 — or drop 2 highest/2 lowest if configured).
* **WKF Tie-Breaker Logic:**
  1. Compare the **lowest dropped score** (higher wins).
  2. If still tied, compare the **highest dropped score** (higher wins).
  3. If still tied, flag for a **Tie-Breaker Kata** round.

#### Business Rules: Kumite Live Match Scoreboard
* **Competitors:** **Aka** (Red) vs **Ao** (Blue).
* **Scoring Buttons:**
  * **Ippon:** `+3` points
  * **Waza-ari:** `+2` points
  * **Yuko:** `+1` point
  * **Undo / Adjust:** Ability to deduct points in case of judge correction.
* **Senshu (First Unopposed Point Advantage):**
  * Toggleable/auto-assigned badge (`SENSHU`) to the first competitor who scores an unopposed point. If the match ends in a tie, the competitor with Senshu wins. Allow manual toggle (e.g., if revoked due to a penalty in the final 15 seconds).
* **Penalties:** Track progressive warnings per competitor: `Chukoku` $\rightarrow$ `Keikoku` $\rightarrow$ `Hansoku-Chui` $\rightarrow$ `Hansoku` (Disqualification — awards win to opponent).
* **Match Timer:** Configurable duration (e.g., `1:30`, `2:00`, `3:00`). Start, Pause, Reset, and manual second adjustment. Visual/audio warning at `15 seconds` remaining (*Atoshi Baraku*).
* **8-Point Lead Rule (Mercy Rule):** If $| \text{AkaScore} - \text{AoScore} | \ge 8$, immediately trigger an **Automatic Win Alert** modal/banner for the scorekeeper to confirm and end the match.

#### SignalR Hub Architecture (`TournamentHub`)
* **Hub Route:** `/hubs/tournament`
* **Groups:** Clients join a ring group via `JoinRingGroup(string ringId)` (e.g., `ring-tatami-1`).
* **Server-to-Client Events:**
  * `ReceiveKumiteState(KumiteStateDto state)` — Broadcasts scores, Senshu, penalties, timer status/remaining ms, and 8-point alert to the TV Display and connected controllers.
  * `ReceiveKataScores(KataStateDto state)` — Broadcasts judge submission status, revealed scores, dropped high/low highlights, and final total.
  * `MatchEnded(MatchResultDto result)` — Updates TV Display with Winner Banner.
* **Reconnection Safety:** Persist every score/penalty mutation to PostgreSQL (`Match.MatchStateJson`) and maintain server-side authoritative timestamps for the match timer so a browser refresh on the TV or tablet never loses match state.

* **Frontend Views:**
  * Tournament Setup & Auto-Bracket Generator (Visual Bracket Tree).
  * **Judge Kata Input Screen (Mobile):** Simple large number picker (`5.0`–`10.0`) + Submit button.
  * **Kumite Controller Screen (Tablet/Phone):** Split Red (Aka) / Blue (Ao) touch buttons for `+3`, `+2`, `+1`, `Senshu`, Penalties, and Timer controls.
  * **Live TV / Projector Display (`/tv/ring/{ringId}`):** Full-screen, zero-clutter, high-contrast dark/red/blue scoreboard designed for 1080p/4K projection.

---

### Module 6: Parent & Student Portal + Announcements
**Purpose:** Give parents and students self-service visibility into training progress, finances, and dojo events.

* **Key Entities:**
  * `Announcement`: `Id`, `Title`, `Body`, `TargetBranchId` (nullable = All Branches), `Category` (`Holiday`, `Grading`, `Tournament`, `TrainingCamp`, `General`), `PublishedAt`, `CreatedByUserId`.
* **Core Features:**
  * **Student/Parent Dashboard:** Displays current belt badge, attendance percentage & calendar view, and next belt exam eligibility progress bar (e.g., *"18 / 24 classes attended toward Green Belt"*).
  * **Receipts Vault:** List of paid/pending invoices with 1-click PDF receipt download.
  * **Belt Syllabus Viewer:** Shows required Kihon, Kata, and Kumite syllabus for their current/next belt.
  * **Tournament Schedule:** Shows upcoming matches, ring assignment, and estimated timings for the student.
  * **Notice Board:** Chronological feed of announcements filtered by the student's branch + global notices.
* **API Endpoints:**
  * `GET /api/portal/me/summary`
  * `GET /api/portal/me/receipts`
  * `GET /api/portal/me/matches`
  * `GET/POST/DELETE /api/announcements`

---

## 4. Security Architecture (Required for Mar 12 Review & Report)

AI agents must implement these security controls across all three layers so they are verifiable in code and documented for the final report:

1. **System / Application Security:**
   * **Authentication:** ASP.NET Core Identity with salted PBKDF2 password hashing and short-lived JWT Access Tokens + secure Refresh Tokens.
   * **Authorization:** Strict `[Authorize(Roles = "...")]` attributes plus custom Branch-Scope validation (never trust a `branchId` query parameter from a `BranchInstructor` without verifying against their assigned branches).
   * **Input Validation & Transport:** FluentValidation or DataAnnotations on all DTOs; strict CORS policy restricting origins to the deployed React frontend; HTTPS enforced in production; basic audit logging (`AuditLog` table recording fee payments, exam finalizations, and user logins).
2. **Database Security (PostgreSQL):**
   * Parameterized queries exclusively via EF Core (prevents SQL Injection).
   * Least-privilege PostgreSQL application user (no superuser credentials in production connection strings).
   * SSL/TLS encrypted database connections (`SSL Mode=Require` on Neon/Supabase) and automated daily backups.
3. **OS / Hosting-Level Security:**
   * Containerized ASP.NET Core runtime running as a **non-root user** in the `Dockerfile`.
   * Secrets (JWT signing key, DB connection string) injected strictly via environment variables—never committed to Git.

---

## 5. Testing Strategy (Required for Feb 21 Test Report)

Every core service must be built with testability in mind to satisfy the CP 402 Testing deliverable:

* **Unit Testing (UT — xUnit):**
  * Belt eligibility calculation (exact boundary tests for classes attended and months elapsed).
  * Kata score calculator (5-judge & 7-judge drop high/low logic + all 3 WKF tie-breaker levels).
  * Kumite scoring engine (Ippon/Waza-ari/Yuko sums, Senshu assignment, Hansoku disqualification, and $| \text{Aka} - \text{Ao} | \ge 8$ mercy rule alert).
  * Absentee consecutive-miss counter and monthly fee duplicate prevention.
* **Integration Testing (IT):**
  * API endpoint tests verifying RBAC & multi-branch isolation (e.g., Branch A instructor receives `403 Forbidden` when requesting Branch B students).
  * Database transaction tests for exam finalization and fee payment receipt generation.
* **System Testing (ST):**
  * End-to-end SignalR synchronization test between Kumite Controller and TV Display (including network disconnect/reconnect recovery).
  * PDF generation verification (QuestPDF receipts, certificates, and QR ID cards).
* **User Acceptance Testing (UAT):**
  * Structured UAT checklist executed with the Chief Instructor and a branch instructor using real sample workflows (attendance, fee receipt, mock tournament).

---

## 6. Clean Architecture & Folder Structure

* **Backend (`/server`):**
  * `Controllers/` (thin HTTP endpoints)
  * `Services/` (pure business logic — unit testable)
  * `Data/Entities/` & `Data/AppDbContext.cs`
  * `DTOs/` (strict request/response contracts)
  * `Hubs/TournamentHub.cs` (SignalR real-time hub)
  * `Documents/` (QuestPDF templates for ID Cards, Receipts, Certificates)
  * `BackgroundServices/` (Monthly fee generator & absentee check)
  * `Tests/` (xUnit project for UT & IT)
* **Frontend (`/client`):**
  * `src/api/` (Axios/Fetch + JWT interceptors)
  * `src/context/` (`AuthContext`)
  * `src/hooks/` (`useSignalR`)
  * `src/pages/{admin,instructor,tournament,portal}/`
  * `src/components/`

---

## 7. Synced MCA CP 402 Milestone Roadmap (Nov 2026 – Mar 2027)

| Target Date | CP 402 Milestone | Academic Deliverables (gDrive) | Parallel SenseiDesk Build Target |
| :--- | :--- | :--- | :--- |
| **Nov 18, 2026** | Project Start | Kick-off & title lock | Initialize Git repo, lock spec |
| **Dec 12, 2026** | **Project Confirmation** | Title, Problem Statement, Abstract/Scope, Feasibility, **Client Letterhead Confirmation & Originality Certificate**, Planned Schedule, Initial Risk Plan, Existing vs. Proposed System | Collect signed dojo acceptance letter; set up `.NET` + `React` + `PostgreSQL` skeleton |
| **Dec 31, 2026** | **Requirements Engineering & Modelling** | Elicitation tools, Classification, QFD, DFD, ER Diagram, Use Cases, Data Dictionary, Process Model | Finalize EF Core Entities & PostgreSQL Migrations (Modules 0–6) |
| **Jan 13, 2027** | **System Design** | Architecture/Module Diagram, UML (Class, Activity, Sequence, Component, Deployment, State), Structure Chart, I/O Design, Schema & DB Design | Build Module 0 (Auth/RBAC), Module 1 (Branches), Module 2 (Students, QR ID, Attendance) |
| **Jan 29, 2027** | **1st Review (25 Marks)** | Scope, Requirements, System Design, Updated Risk Management Plan | Complete Module 3 (Belt Grading & PDF Certificates) & Module 4 (Fees & PDF Receipts) |
| **Feb 15, 2027** | **Coding / Implementation** | Hardware/Software Reqs, UI Design, Implementation Screenshots with Descriptions | Complete Module 5 (Brackets, Kata/Kumite SignalR Engine & TV Display) & Module 6 (Parent Portal) |
| **Feb 21, 2027** | **Testing** | Test Strategy + UT, IT, ST, UAT Test Cases & Results (Test Report) | Run xUnit UT/IT suite, SignalR stress tests, and UAT with Chief Instructor |
| **Mar 3, 2027** | **2nd Review (25 Marks)** | Implementation & Testing, Merits/Limitations/Future Scope, Actual Schedule, Risk Plan, User Manual, Gantt/PERT, Annexures | Deploy live to Vercel + Render + Neon; capture final high-res screenshots for report |
| **Mar 12, 2027** | **3rd Review** | Completed 100–120 page Report (Times New Roman 12pt/14pt, Navy Blue hardbound prep), Maintenance Plan, OS/DB/System Security Docs | Finalize security & maintenance documentation; obtain dojo Completion Certificate |
| **Mar 23 – Late Mar 2027** | **Internal & University Exam** | Internal Eval (100 Marks) + External University Exam (150 Marks) | Live demo rehearsal (Mobile Attendance + Live TV Scoreboard via SignalR) |