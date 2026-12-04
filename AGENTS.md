# AGENTS.md — SenseiDesk Coding Guidelines & Guardrails

This file is the mandatory instruction manual for all AI coding agents (Antigravity, Cursor, Copilot, etc.) working on **SenseiDesk – Karate School & Tournament System**.

---

## 1. Single Source of Truth
Before writing, scaffolding, or refactoring any code, **always consult**:
1. `docs/SENSEIDESK_MASTER_SPEC.md` — Business rules, roles, modules, and academic compliance.
2. `docs/SENSEIDESK_SDD.md` — Database schema, REST endpoints, SignalR hub contracts, and algorithms.

* **Locked Official Title:** `SenseiDesk – Karate School & Tournament System`. Never alter or abbreviate this title in UI headers, page `<title>` tags, PDF templates, or documentation.

---

## 2. Locked Technology Stack & Versions
Do not introduce unapproved frameworks, ORMs, or state management libraries without explicit developer approval.

* **Backend (`/backend/SenseiDesk.API`):**
  * ASP.NET Core Web API on **.NET 10 (LTS)** (Controller-based, not Minimal APIs).
  * Entity Framework Core 10 + `Npgsql.EntityFrameworkCore.PostgreSQL`.
  * ASP.NET Core SignalR (`/hubs/tournament`).
  * `QuestPDF` (ID cards, receipts, belt certificates) & `QRCoder`.
  * JWT Bearer Authentication + secure password hashing.
  * Testing: `xUnit` + `Moq`.
* **Frontend (`/frontend`):**
  * React 19 + Vite (Node 24 LTS).
  * Tailwind CSS v4 (`@tailwindcss/vite`).
  * `react-router-dom`, `axios`, `@microsoft/signalr` (v10), `lucide-react`.
* **Database:**
  * PostgreSQL 19 (local dev). **Important:** Use standard EF Core migrations and standard PostgreSQL syntax (avoid PostgreSQL 19-exclusive SQL features) so deployment to free cloud hosts (Neon/Supabase) remains seamless.

---

## 3. Code Ownership & Simplicity Rules (MCA CP 402 Compliance)
This is an individual MCA Main Project where the student must understand, own, and defend every file during academic reviews and viva.

1. **Keep Architecture Clean & Direct:** Use a straightforward `Controller -> Service -> AppDbContext` flow. **Do NOT** introduce MediatR, CQRS, generic repository wrappers over EF Core, or over-engineered design patterns.
2. **Thin Controllers, Testable Services:** Controllers handle HTTP routing, validation, and status codes only. All domain logic (belt eligibility, WKF Kata math, Kumite 8-point mercy rule, bracket generation) lives in `Services/` with clear interfaces.
3. **Clear Naming & Comments:** Write idiomatic C# and React code with concise XML/inline comments on non-obvious domain logic (especially WKF tie-breakers, bracket bye math, and branch-scope authorization).
4. **Explain Every Change:** After creating or editing files, provide a short summary of what was added and how it connects to the SDD so the developer can review and verify it immediately.

---

## 4. Non-Negotiable Domain & Security Rules
* **Strict Branch Isolation:** A `BranchInstructor` must **never** be able to view or modify students, attendance, or fees outside their assigned branch(es). Always enforce this in the backend service/authorization layer using authenticated JWT claims—never trust a `branchId` sent from the client alone.
* **No Secrets in Git:** Never hardcode JWT keys, database passwords, or connection strings. Read them from configuration / environment variables / User Secrets.
* **Transactional Integrity:** Wrap multi-step database mutations (`MarkInvoicePaid` and `FinalizeExam`) in explicit EF Core transactions (`BeginTransactionAsync`).
* **SignalR State Safety:** For live Kumite/Kata matches, always persist `MatchStateJson` to PostgreSQL *before* broadcasting updates to a Ring group (`ring-{ringName}`), so a TV or tablet refresh recovers state cleanly.
* **Duplicate Prevention:** Respect unique composite indexes (`AttendanceRecords` per student/batch/date, and `FeeInvoices` per student/billing month for monthly tuition).
* **Standardized Errors:** Return RFC 7807 `ProblemDetails` on API errors; never expose raw stack traces in production.

---

## 5. UI / UX Guidelines
* **Mobile-First Dojo Floor:** Instructor attendance sheets and Kumite/Kata judge controls must use large touch targets (`min-h-12`), clear visual feedback, and minimal typing.
* **Standard Color Coding:**
  * Kumite: **Aka (Red)** `#DC2626` vs **Ao (Blue)** `#2563EB`.
  * Attendance & Fees: Green (Present/Paid), Yellow (Pending), Red (Absent/Overdue).
* **TV / Projector View (`/tv/ring/:ringName`):** Full-viewport (`100vw x 100vh`), zero navigation chrome, high-contrast dark background (`#0F172A`), and `tabular-nums` for scores and timers.

---

## 6. Development Workflow (Vertical Slicing)
Work strictly **one vertical slice at a time**. Do not scaffold all modules in a single pass.

1. **Slice 1:** `AppDbContext`, core Entities & Initial Migration, Seed Data (Roles, ChiefInstructor, 12-step Belt Order, Branches), JWT Auth, and Branch CRUD.
2. **Slice 2:** Student Profiles, QR Dojo ID Card PDF, One-Tap Attendance, QR Check-in, and Absentee Alerts.
3. **Slice 3:** Belt Grading Eligibility, Digital Grading Sheet, Exam Finalization, and PDF Promotion Certificates.
4. **Slice 4:** Monthly Fee Generator, Payment Recording, Instant PDF Receipts, and Optional Gear Inventory.
5. **Slice 5:** Tournament Categories, Auto-Bracket Generator, WKF Kata Calculator, SignalR Kumite Live Controller, and TV Display.
6. **Slice 6:** Parent/Student Portal, Announcements Notice Board, and Audit Logs.

*Always add or update xUnit tests whenever implementing core business logic in `Services/`.*