# Software Design Document (SDD)
## SenseiDesk – Karate School & Tournament System

| Document Control | Details |
| :--- | :--- |
| **Project Title (Locked)** | SenseiDesk – Karate School & Tournament System |
| **Author / Developer** | Abi Binu (MCA Final Project – CP 402, Batch 2025–2027) |
| **Version** | 1.0 |
| **Date** | November 20, 2026 |
| **Target Academic Milestone** | System Design Submission (January 13, 2027) & 1st Review (January 29, 2027) |
| **Technology Stack** | ASP.NET Core Web API, EF Core, SignalR, PostgreSQL, React (TypeScript), Tailwind CSS, QuestPDF, QRCoder |

---

## 1. Introduction

### 1.1 Purpose
This Software Design Document (SDD) defines the technical architecture, database schema, modular decomposition, behavioral UML models, interface specifications, and core algorithms for **SenseiDesk – Karate School & Tournament System**. It bridges the gap between requirements engineering and implementation, serving as the authoritative engineering blueprint for development, testing, and academic evaluation.

### 1.2 Scope
SenseiDesk replaces manual attendance registers, paper fee books, and physical tournament score sheets across a multi-branch karate academy (Main Dojo and satellite branches such as Prakkanam). The design covers seven core areas:
1. Authentication & Role-Based/Branch-Scoped Access Control (RBAC).
2. Multi-Branch & Class Batch Management.
3. Student Profiling, QR-Enabled Digital Dojo IDs, One-Tap Attendance, and Absentee Alerts.
4. Custom Kyu/Dan Belt Grading, Automated Eligibility, and Printable PDF Certificates.
5. Monthly & Event Fee Management, Instant PDF Receipts, and Optional Gear Stock Tracking.
6. Automated Tournament Brackets, WKF-Compliant Kata Scoring, and Real-Time Kumite Scoreboards synchronized via SignalR to spectator TV/Projector displays.
7. Parent & Student Self-Service Portal and Academy Notice Board.

### 1.3 Definitions, Acronyms & Domain Terms
* **Aka / Ao:** Red competitor (*Aka*) and Blue competitor (*Ao*) in Kumite matches.
* **Kyu / Dan:** Colored belt grades (*Kyu*) and Black belt degrees (*Dan*).
* **Kihon / Kata / Kumite:** Basics, Forms, and Sparring—the core disciplines evaluated in karate.
* **Senshu:** First unopposed point advantage awarded in a Kumite match; acts as a tie-breaker if scores are equal at full time.
* **WKF:** World Karate Federation (standard governing rules for Kata and Kumite scoring).
* **RBAC:** Role-Based Access Control.
* **SignalR:** ASP.NET Core library enabling real-time, bi-directional WebSocket communication between server and connected clients.

---

## 2. System Architecture

### 2.1 High-Level Architecture (3-Tier + Real-Time Event Layer)
SenseiDesk uses a decoupled **Client–Server Architecture** with a **Layered Clean Architecture** on the backend and a **Single Page Application (SPA)** on the frontend. Standard CRUD operations flow over HTTPS REST APIs, while live tournament updates flow over persistent SignalR WebSockets.

```mermaid
graph TB
    subgraph Clients["Presentation Layer (React + TypeScript + Tailwind CSS)"]
        AdminUI["Chief Instructor Portal (Desktop/Mobile)"]
        InstUI["Branch Instructor App (Mobile-First)"]
        ParentUI["Parent / Student Portal"]
        JudgeUI["Judge / Scorekeeper Controller (Tablet/Phone)"]
        TvUI["Spectator Live TV / Projector Display"]
    end

    subgraph Backend["Application Layer (ASP.NET Core Web API)"]
        Auth["Identity + JWT & Branch-Scope Guard"]
        Controllers["REST API Controllers"]
        Hub["SignalR Hub (/hubs/tournament)"]
        Services["Domain Services (Eligibility, WKF Scoring, Brackets, Fees)"]
        PDF["Document Engine (QuestPDF + QRCoder)"]
        BgJobs["Background Services (Monthly Fees, Absentee Alerts)"]
    end

    subgraph Data["Data Layer"]
        EFCore["Entity Framework Core (Npgsql)"]
        PG[("PostgreSQL Database")]
    end

    AdminUI & InstUI & ParentUI -->|HTTPS / REST + JWT| Auth
    JudgeUI -->|HTTPS + WebSocket| Auth
    TvUI -->|WebSocket Subscribe| Hub

    Auth --> Controllers
    Auth --> Hub
    Controllers --> Services
    Hub --> Services
    Services --> PDF
    Services --> EFCore
    BgJobs --> Services
    EFCore --> PG
```

### 2.2 Component Diagram
The backend is organized into cohesive internal components to ensure maintainability, clear code ownership, and unit testability.

```mermaid
flowchart LR
    subgraph ClientApp["React SPA (Vercel)"]
        Router["React Router + Role Guards"]
        ApiClient["Axios HTTP Client (JWT Interceptor)"]
        SignalRHook["useSignalR Hook"]
        UIModules["Feature Views (Admin, Instructor, Tournament, Portal)"]
    end

    subgraph ServerApp["ASP.NET Core API (Docker on Render)"]
        Middleware["Exception & CORS Middleware"]
        REST["Controllers Layer"]
        RT["TournamentHub (SignalR)"]
        Biz["Business Services Layer"]
        DocGen["QuestPDF & QRCoder Templates"]
        Worker["IHostedService Workers"]
        DAL["AppDbContext (EF Core)"]
    end

    subgraph Database["Managed PostgreSQL (Neon / Supabase)"]
        Tables[("Relational Tables & Indexes")]
    end

    UIModules --> Router
    UIModules --> ApiClient
    UIModules --> SignalRHook
    ApiClient --> Middleware --> REST --> Biz
    SignalRHook <--> RT <--> Biz
    Biz --> DocGen
    Biz --> DAL
    Worker --> Biz
    DAL --> Tables
```

### 2.3 Deployment Diagram (₹0 Cloud Hosting Tier)
To keep operational and trial costs at ₹0 during development and deployment, the system is containerized and distributed across free-tier cloud providers with TLS encryption enforced end-to-end.

```mermaid
graph LR
    subgraph Devices["End-User Devices"]
        Mobile["Instructor / Parent Phones"]
        Tablet["Tournament Judge Tablets"]
        TV["Dojo TV / Projector (Browser)"]
    end

    subgraph Vercel["Vercel Edge Network"]
        SPA["Static React + Tailwind Bundle"]
    end

    subgraph Render["Render Web Service (Linux Docker - Non-Root)"]
        API["ASP.NET Core API + SignalR Server"]
    end

    subgraph Neon["Neon / Supabase Cloud"]
        DB[("PostgreSQL 16 (SSL Mode=Require)")]
    end

    Mobile & Tablet & TV -->|HTTPS| SPA
    Mobile & Tablet & TV -->|HTTPS / WSS| API
    API -->|TLS Encrypted TCP 5432| DB
```

---

## 3. Modular Design & Structure Chart

### 3.1 System Structure Chart
```mermaid
graph TD
    Root["SenseiDesk – Karate School & Tournament System"]
    Root --> M0["M0: Auth & RBAC"]
    Root --> M1["M1: Branch & Class Mgmt"]
    Root --> M2["M2: Student & Attendance"]
    Root --> M3["M3: Belt Grading"]
    Root --> M4["M4: Fees & Inventory"]
    Root --> M5["M5: Tournament & Live Scoreboard"]
    Root --> M6["M6: Parent Portal & Notices"]

    M0 --> M0a["JWT Login & Refresh"]
    M0 --> M0b["Branch-Scope Handler"]
    M0 --> M0c["Audit Logger"]

    M1 --> M1a["Branch CRUD"]
    M1 --> M1b["Class Batch Scheduler"]
    M1 --> M1c["Instructor Assignment"]

    M2 --> M2a["Student Profiles"]
    M2 --> M2b["QR Dojo ID Card PDF"]
    M2 --> M2c["One-Tap & QR Attendance"]
    M2 --> M2d["Absentee Alert Engine"]

    M3 --> M3a["Belt Rank & Syllabus"]
    M3 --> M3b["Eligibility Calculator"]
    M3 --> M3c["Digital Grading Sheet"]
    M3 --> M3d["Certificate PDF Generator"]
    M3 --> M3e["Belt Test Fee Calculator"]

    M4 --> M4a["Monthly Fee Scheduler"]
    M4 --> M4b["Payment & Receipt PDF"]
    M4 --> M4c["Gear Stock Tracker"]

    M5 --> M5a["Auto Bracket Generator"]
    M5 --> M5b["WKF Kata Calculator"]
    M5 --> M5c["Kumite Live Controller"]
    M5 --> M5d["SignalR TV Broadcast"]

    M6 --> M6a["Progress & Receipts View"]
    M6 --> M6b["Notice Board"]
```

### 3.2 Module Descriptions

| Module | Primary Responsibility | Key Inputs | Key Outputs |
| :--- | :--- | :--- | :--- |
| **M0: Auth & RBAC** | User authentication, JWT issuance, role & branch enforcement, audit trails. | Credentials, Refresh Token, Role/Branch claims. | Access/Refresh JWTs, `401`/`403` guards, `AuditLog` entries. |
| **M1: Branch & Class** | Manage main dojo, satellite branches, class schedules, and instructor mappings. | Branch details, batch timings, instructor user IDs. | Active branch list, instructor-scoped class schedules. |
| **M2: Student & Attendance** | Student lifecycle, unique Dojo ID generation, rapid daily attendance, drop-off detection. | Student bio/medical data, daily P/A toggles or QR scans. | Student roster, QuestPDF QR ID card, attendance logs, absentee alerts. |
| **M3: Belt Grading** | Manage Kyu/Dan ranks, compute exam readiness, record examiner marks, promote students. | Attendance/date history, Kihon/Kata/Kumite/Fitness scores. | Eligible candidate queue, pass/fail results, serialized PDF certificates. |
| **M4: Fees & Inventory** | Automate monthly invoices, track exam/tournament fees, issue receipts, manage gear stock. | Fee rules, payment confirmation, gear stock updates. | Pending/Overdue/Paid ledgers, serialized PDF fee receipts, stock counts. |
| **M5: Tournament Engine** | Group athletes, build brackets, compute WKF Kata scores, run live Kumite matches. | Athlete entries, 5/7 judge Kata scores, Kumite point/penalty taps. | Bracket trees, ranked Kata results, live SignalR TV scoreboard state. |
| **M6: Parent Portal** | Self-service read-only portal for parents/students plus academy announcements. | Parent/Student JWT, announcement payloads. | Child attendance %, belt progress bar, downloadable receipts, notice feed. |

---

## 4. Database Design (PostgreSQL)

### 4.1 Entity-Relationship (ER) Diagram
```mermaid
erDiagram
    USERS ||--o{ INSTRUCTOR_ASSIGNMENTS : "assigned_to"
    USERS ||--o{ STUDENTS : "parent_of"
    BRANCHES ||--o{ CLASS_BATCHES : "contains"
    BRANCHES ||--o{ INSTRUCTOR_ASSIGNMENTS : "has"
    BRANCHES ||--o{ STUDENTS : "enrolls"
    BRANCHES ||--o{ ANNOUNCEMENTS : "targets"
    CLASS_BATCHES ||--o{ STUDENTS : "groups"
    CLASS_BATCHES ||--o{ ATTENDANCE_RECORDS : "tracks"

    BELT_RANKS ||--o{ STUDENTS : "current_belt"
    BELT_RANKS ||--o{ GRADING_CANDIDATES : "target_belt"
    STUDENTS ||--o{ ATTENDANCE_RECORDS : "has"
    STUDENTS ||--o{ GRADING_CANDIDATES : "attempts"
    GRADING_EXAMS ||--o{ GRADING_CANDIDATES : "includes"

    STUDENTS ||--o{ FEE_INVOICES : "billed"
    GEAR_ITEMS ||--o{ GEAR_ISSUE_LOGS : "issued"
    STUDENTS ||--o{ GEAR_ISSUE_LOGS : "receives"
    FEE_INVOICES ||--o| GEAR_ISSUE_LOGS : "links"

    TOURNAMENTS ||--o{ TOURNAMENT_CATEGORIES : "defines"
    TOURNAMENT_CATEGORIES ||--o{ TOURNAMENT_ENTRIES : "registers"
    STUDENTS ||--o{ TOURNAMENT_ENTRIES : "enters"
    TOURNAMENT_CATEGORIES ||--o{ MATCHES : "schedules"
    TOURNAMENT_CATEGORIES ||--o{ KATA_PERFORMANCES : "evaluates"
    STUDENTS ||--o{ KATA_PERFORMANCES : "performs"
```

### 4.2 Detailed Relational Schema Specifications

All primary keys use `UUID` (`uuid_generate_v4()`) or `INT GENERATED BY DEFAULT AS IDENTITY` (standardized here as `UUID` for security against ID enumeration, except lookup tables like `BeltRanks`). Timestamps use `TIMESTAMPTZ` stored in UTC.

#### A. Core Identity & Organization Tables

**1. `Users` (Extends ASP.NET Core Identity `AspNetUsers`)**
| Column | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `Id` | `UUID` | `PK` | Unique user identifier |
| `FullName` | `VARCHAR(120)` | `NOT NULL` | Display name |
| `Email` | `VARCHAR(150)` | `UNIQUE, NOT NULL` | Login email |
| `PhoneNumber` | `VARCHAR(20)` | `NULL` | Contact / WhatsApp number |
| `PasswordHash` | `TEXT` | `NOT NULL` | PBKDF2 salted hash |
| `IsActive` | `BOOLEAN` | `DEFAULT TRUE` | Account status |
| `CreatedAt` | `TIMESTAMPTZ` | `DEFAULT NOW()` | Creation timestamp |

**2. `Branches`**
| Column | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `Id` | `UUID` | `PK` | Branch ID |
| `Name` | `VARCHAR(100)` | `UNIQUE, NOT NULL` | e.g., Main Dojo, Prakkanam |
| `Address` | `TEXT` | `NOT NULL` | Physical address |
| `ContactPhone` | `VARCHAR(20)` | `NOT NULL` | Branch phone |
| `IsActive` | `BOOLEAN` | `DEFAULT TRUE` | Soft delete flag |

**3. `ClassBatches`**
| Column | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `Id` | `UUID` | `PK` | Batch ID |
| `BranchId` | `UUID` | `FK -> Branches(Id)` | Parent branch |
| `Name` | `VARCHAR(100)` | `NOT NULL` | e.g., Kids Evening Batch |
| `DaysOfWeek` | `VARCHAR(50)` | `NOT NULL` | e.g., `Mon,Wed,Fri` |
| `StartTime` | `TIME` | `NOT NULL` | Class start time |
| `EndTime` | `TIME` | `NOT NULL` | Class end time |

**4. `InstructorAssignments`**
| Column | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `Id` | `UUID` | `PK` | Assignment ID |
| `UserId` | `UUID` | `FK -> Users(Id)` | Instructor user |
| `BranchId` | `UUID` | `FK -> Branches(Id)` | Assigned branch |
| `ClassBatchId` | `UUID` | `FK -> ClassBatches(Id), NULL` | Null = whole branch access |

#### B. Student & Attendance Tables

**5. `BeltRanks`**
| Column | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `Id` | `INT` | `PK, IDENTITY` | Belt ID |
| `Name` | `VARCHAR(50)` | `UNIQUE, NOT NULL` | White, Yellow, ..., Black |
| `OrderIndex` | `INT` | `UNIQUE, NOT NULL` | Progression order (`1` to `12+`) |
| `MinClassesRequired` | `INT` | `NOT NULL` | Min classes since last exam |
| `MinMonthsRequired` | `INT` | `NOT NULL` | Min months since last exam |
| `ColorHex` | `VARCHAR(7)` | `NOT NULL` | UI badge hex color |
| `SyllabusMarkdown` | `TEXT` | `NULL` | Kihon/Kata/Kumite syllabus |

**6. `Students`**
| Column | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `Id` | `UUID` | `PK` | Student ID |
| `DojoIdNumber` | `VARCHAR(30)` | `UNIQUE, NOT NULL` | Auto-generated (e.g., `SD-2026-0001`) |
| `BranchId` | `UUID` | `FK -> Branches(Id)` | Enrolled branch |
| `ClassBatchId` | `UUID` | `FK -> ClassBatches(Id)` | Primary class batch |
| `ParentUserId` | `UUID` | `FK -> Users(Id), NULL` | Linked parent/student portal login |
| `CurrentBeltId` | `INT` | `FK -> BeltRanks(Id)` | Current belt rank |
| `FullName` | `VARCHAR(120)` | `NOT NULL` | Student full name |
| `PhotoUrl` | `TEXT` | `NULL` | Profile photo path/URL |
| `DateOfBirth` | `DATE` | `NOT NULL` | Used for tournament age categories |
| `Gender` | `VARCHAR(15)` | `NOT NULL` | `Male`, `Female`, `Other` |
| `WeightKg` | `DECIMAL(5,2)` | `NOT NULL` | Used for Kumite weight classes |
| `ParentName` | `VARCHAR(120)` | `NOT NULL` | Guardian name |
| `ParentPhone` | `VARCHAR(20)` | `NOT NULL` | Guardian phone |
| `EmergencyContact` | `VARCHAR(20)` | `NOT NULL` | Emergency phone |
| `MedicalNotes` | `TEXT` | `NULL` | Allergies, asthma, injuries |
| `JoinDate` | `DATE` | `NOT NULL` | Enrollment date |
| `LastGradingDate` | `DATE` | `NULL` | Date of most recent promotion |
| `MonthlyFeeAmount` | `DECIMAL(10,2)` | `NOT NULL` | Custom or standard monthly fee |
| `IsActive` | `BOOLEAN` | `DEFAULT TRUE` | Active enrollment flag |

**7. `AttendanceRecords`**
| Column | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `Id` | `UUID` | `PK` | Record ID |
| `StudentId` | `UUID` | `FK -> Students(Id)` | Student |
| `ClassBatchId` | `UUID` | `FK -> ClassBatches(Id)` | Class batch |
| `AttendanceDate` | `DATE` | `NOT NULL` | Session date |
| `Status` | `VARCHAR(15)` | `NOT NULL` | `Present`, `Absent`, `Excused` |
| `MarkedByUserId` | `UUID` | `FK -> Users(Id)` | Instructor who marked |
| `MarkedAt` | `TIMESTAMPTZ` | `DEFAULT NOW()` | Audit timestamp |
* **Composite Unique Index:** `UX_Attendance_Student_Batch_Date (StudentId, ClassBatchId, AttendanceDate)` prevents duplicate attendance entries.

#### C. Belt Grading Tables

**8. `GradingExams`**
| Column | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `Id` | `UUID` | `PK` | Exam ID |
| `Title` | `VARCHAR(150)` | `NOT NULL` | e.g., Winter Kyu Grading 2026 |
| `ExamDate` | `DATE` | `NOT NULL` | Scheduled date |
| `BranchId` | `UUID` | `FK -> Branches(Id), NULL` | Null = Academy-wide |
| `Status` | `VARCHAR(20)` | `NOT NULL` | `Scheduled`, `InProgress`, `Completed` |

**9. `GradingCandidates`**
| Column | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `Id` | `UUID` | `PK` | Candidate record ID |
| `ExamId` | `UUID` | `FK -> GradingExams(Id)` | Parent exam |
| `StudentId` | `UUID` | `FK -> Students(Id)` | Candidate |
| `TargetBeltId` | `INT` | `FK -> BeltRanks(Id)` | Belt being tested for |
| `KihonScore` | `DECIMAL(5,2)` | `DEFAULT 0` | Basics score (0–25) |
| `KataScore` | `DECIMAL(5,2)` | `DEFAULT 0` | Forms score (0–25) |
| `KumiteScore` | `DECIMAL(5,2)` | `DEFAULT 0` | Sparring score (0–25) |
| `FitnessScore` | `DECIMAL(5,2)` | `DEFAULT 0` | Conditioning score (0–25) |
| `TotalScore` | `DECIMAL(5,2)` | `DEFAULT 0` | Computed sum (0–100) |
| `Passed` | `BOOLEAN` | `DEFAULT FALSE` | Pass/Fail flag |
| `ExaminerRemarks` | `TEXT` | `NULL` | Examiner feedback |
| `CertificateSerialNumber` | `VARCHAR(50)` | `UNIQUE, NULL` | Generated on finalization |
| `PromotedAt` | `TIMESTAMPTZ` | `NULL` | Promotion timestamp |

#### D. Fees & Inventory Tables

**10. `FeeInvoices`**
| Column | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `Id` | `UUID` | `PK` | Invoice ID |
| `ReceiptNumber` | `VARCHAR(50)` | `UNIQUE, NULL` | Generated upon payment |
| `StudentId` | `UUID` | `FK -> Students(Id)` | Billed student |
| `FeeType` | `VARCHAR(30)` | `NOT NULL` | `MonthlyTuition`, `BeltExam`, `AnnualRenewal`, `Tournament`, `GearPurchase` |
| `BillingMonth` | `VARCHAR(7)` | `NULL` | Format `YYYY-MM` (for monthly fees) |
| `Amount` | `DECIMAL(10,2)` | `NOT NULL` | Invoice amount in INR |
| `DueDate` | `DATE` | `NOT NULL` | Payment deadline |
| `Status` | `VARCHAR(15)` | `NOT NULL` | `Pending`, `Paid`, `Overdue` |
| `PaidAt` | `TIMESTAMPTZ` | `NULL` | Payment timestamp |
| `PaymentMethod` | `VARCHAR(20)` | `NULL` | `Cash`, `UPI`, `BankTransfer` |
| `CollectedByUserId` | `UUID` | `FK -> Users(Id), NULL` | Staff who received payment |
* **Partial Unique Index:** `UX_MonthlyFee_Student_Month (StudentId, BillingMonth) WHERE FeeType = 'MonthlyTuition'` prevents duplicate monthly bills.

**11. `GearItems` & `GearIssueLogs` (Optional Module)**
* `GearItems`: `Id (PK)`, `Name`, `Category`, `StockQuantity (INT, CHECK >= 0)`, `UnitPrice (DECIMAL)`.
* `GearIssueLogs`: `Id (PK)`, `GearItemId (FK)`, `StudentId (FK)`, `Quantity (INT)`, `IssuedAt (TIMESTAMPTZ)`, `LinkedInvoiceId (FK, NULL)`.

#### E. Tournament & Live Scoreboard Tables

**12. `Tournaments`**
| Column | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `Id` | `UUID` | `PK` | Tournament ID |
| `Name` | `VARCHAR(150)` | `NOT NULL` | Event name |
| `EventDate` | `DATE` | `NOT NULL` | Tournament date |
| `Location` | `VARCHAR(200)` | `NOT NULL` | Venue |
| `Status` | `VARCHAR(20)` | `NOT NULL` | `Registration`, `Active`, `Completed` |

**13. `TournamentCategories`**
| Column | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `Id` | `UUID` | `PK` | Category ID |
| `TournamentId` | `UUID` | `FK -> Tournaments(Id)` | Parent tournament |
| `Name` | `VARCHAR(120)` | `NOT NULL` | e.g., Sub-Junior Boys Kumite -40kg |
| `Discipline` | `VARCHAR(15)` | `NOT NULL` | `Kata` or `Kumite` |
| `Gender` | `VARCHAR(15)` | `NOT NULL` | `Male`, `Female`, `Mixed` |
| `MinAge` / `MaxAge` | `INT` | `NOT NULL` | Age bracket bounds |
| `MinWeightKg` / `MaxWeightKg` | `DECIMAL(5,2)` | `NULL` | Weight bounds (for Kumite) |
| `MinBeltOrder` / `MaxBeltOrder` | `INT` | `NOT NULL` | Belt rank bounds |

**14. `TournamentEntries`**
* `Id (PK)`, `CategoryId (FK)`, `StudentId (FK)`, `SeedNumber (INT)`. Unique index on `(CategoryId, StudentId)`.

**15. `Matches`**
| Column | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `Id` | `UUID` | `PK` | Match ID |
| `CategoryId` | `UUID` | `FK -> TournamentCategories(Id)` | Category |
| `RoundNumber` | `INT` | `NOT NULL` | `1` = Round 1, etc. |
| `MatchNumber` | `INT` | `NOT NULL` | Bracket slot number |
| `NextMatchId` | `UUID` | `FK -> Matches(Id), NULL` | Pointer for winner advancement |
| `RingName` | `VARCHAR(50)` | `NULL` | e.g., `Tatami-1` |
| `AkaStudentId` | `UUID` | `FK -> Students(Id), NULL` | Red competitor |
| `AoStudentId` | `UUID` | `FK -> Students(Id), NULL` | Blue competitor |
| `WinnerStudentId` | `UUID` | `FK -> Students(Id), NULL` | Match winner |
| `Status` | `VARCHAR(20)` | `NOT NULL` | `Scheduled`, `Live`, `Completed` |
| `MatchStateJson` | `JSONB` | `NULL` | Snapshot of scores, Senshu, penalties, timer |

**16. `KataPerformances`**
| Column | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `Id` | `UUID` | `PK` | Performance ID |
| `CategoryId` | `UUID` | `FK -> TournamentCategories(Id)` | Kata category |
| `StudentId` | `UUID` | `FK -> Students(Id)` | Athlete |
| `RoundNumber` | `INT` | `NOT NULL` | Round index |
| `KataName` | `VARCHAR(100)` | `NOT NULL` | Performed Kata |
| `JudgeScoresJson` | `JSONB` | `NOT NULL` | Array of judge scores (`5.0`–`10.0`) |
| `DroppedHigh` | `DECIMAL(4,2)` | `NOT NULL` | Highest dropped score |
| `DroppedLow` | `DECIMAL(4,2)` | `NOT NULL` | Lowest dropped score |
| `FinalScore` | `DECIMAL(5,2)` | `NOT NULL` | Sum of remaining scores |

#### F. Announcements & Security Audit Tables

**17. `Announcements`:** `Id (PK)`, `Title`, `Body`, `Category`, `TargetBranchId (FK, NULL)`, `PublishedAt`, `CreatedByUserId (FK)`.
**18. `AuditLogs`:** `Id (PK)`, `UserId (FK)`, `Action` (e.g., `FEE_PAID`, `EXAM_FINALIZED`, `LOGIN_FAILED`), `EntityName`, `EntityId`, `DetailsJson (JSONB)`, `IpAddress`, `CreatedAt`.

---

## 5. UML Behavioral & Structural Models

### 5.1 Core Domain Class Diagram (Service Layer)
```mermaid
classDiagram
    class IAttendanceService {
        +MarkBulkAttendanceAsync(batchId, date, entries)
        +CheckInByQrAsync(dojoIdNumber, batchId)
        +GetAbsenteeAlertsAsync(branchId, threshold)
    }

    class IGradingService {
        +GetEligibleStudentsAsync(branchId)
        +RecordScoresAsync(candidateId, scoresDto)
        +FinalizeExamAsync(examId)
        +GenerateCertificatePdfAsync(candidateId) byte[]
    }

    class IFeeService {
        +GenerateMonthlyInvoicesAsync(month)
        +MarkInvoicePaidAsync(invoiceId, paymentDto)
        +GenerateReceiptPdfAsync(invoiceId) byte[]
    }

    class ITournamentService {
        +AutoAssignCategoriesAsync(tournamentId)
        +GenerateBracketsAsync(categoryId)
        +CalculateKataScore(scores[]) KataResultDto
        +ApplyKumiteEventAsync(matchId, eventDto) KumiteStateDto
    }

    class TournamentHub {
        +JoinRingGroup(ringName)
        +SendKumiteAction(ringName, matchId, action)
        +SubmitKataJudgeScore(ringName, performanceId, judgeIndex, score)
    }

    TournamentHub --> ITournamentService : delegates logic
```

### 5.2 Sequence Diagram: Live Kumite Scoring via SignalR
This sequence illustrates how a scorekeeper tapping **Ippon (+3)** on a tablet updates both the database and the spectator TV display in real time, including the automatic 8-point mercy rule trigger.

```mermaid
sequenceDiagram
    actor Scorekeeper as Scorekeeper (Tablet)
    participant Hub as TournamentHub (SignalR)
    participant Service as TournamentService
    participant DB as PostgreSQL
    participant TV as Spectator TV Display

    Scorekeeper->>Hub: SendKumiteAction("Tatami-1", matchId, {side: "Aka", action: "IPPON"})
    Hub->>Service: ApplyKumiteEventAsync(matchId, action)
    Service->>DB: Fetch Match & MatchStateJson
    DB-->>Service: Current State (Aka: 5, Ao: 0)
    Service->>Service: Add +3 to Aka (Aka: 8, Ao: 0)<br/>Check |8 - 0| >= 8 -> MercyRuleAlert = true
    Service->>DB: Update MatchStateJson (Commit)
    DB-->>Service: Saved
    Service-->>Hub: Updated KumiteStateDto
    Hub-->>Scorekeeper: ReceiveKumiteState(dto + MercyRuleAlert)
    Hub-->>TV: ReceiveKumiteState(dto) [Broadcast to Group "Tatami-1"]
    TV->>TV: Render Aka = 8 & Highlight "8-POINT LEAD"
```

### 5.3 Sequence Diagram: Belt Grading Finalization & Certificate Generation
```mermaid
sequenceDiagram
    actor Chief as Chief Instructor
    participant API as GradingController
    participant Service as GradingService
    participant DB as PostgreSQL
    participant PDF as QuestPDF Engine

    Chief->>API: POST /api/grading/exams/{id}/finalize
    API->>Service: FinalizeExamAsync(examId)
    Service->>DB: Begin Transaction
    Service->>DB: Fetch Exam & All Candidates
    loop For each Candidate where Passed == true
        Service->>Service: Generate unique CertificateSerialNumber
        Service->>DB: Update Student.CurrentBeltId & LastGradingDate
        Service->>DB: Update GradingCandidate.PromotedAt & SerialNumber
    end
    Service->>DB: Update GradingExam.Status = "Completed"
    Service->>DB: Insert AuditLog("EXAM_FINALIZED")
    Service->>DB: Commit Transaction
    Service-->>API: ExamSummaryDto
    API-->>Chief: 200 OK (Exam Finalized)

    Chief->>API: GET /api/grading/candidates/{cid}/certificate
    API->>PDF: RenderCertificate(student, belt, serial, signatureImg)
    PDF-->>API: application/pdf byte[]
    API-->>Chief: Download PDF Certificate
```

### 5.4 State Machine Diagrams

#### A. Fee Invoice Lifecycle
```mermaid
stateDiagram-v2
    [*] --> Pending : Monthly Job / Manual Create
    Pending --> Paid : Payment Recorded (Generates ReceiptNumber)
    Pending --> Overdue : CurrentDate > DueDate (Background Job)
    Overdue --> Paid : Late Payment Recorded (Generates ReceiptNumber)
    Paid --> [*] : Immutable Financial Record
```

#### B. Kumite Match Lifecycle
```mermaid
stateDiagram-v2
    [*] --> Scheduled : Bracket Generated
    Scheduled --> Live : Scorekeeper Starts Match
    Live --> Paused : Timer Paused / Judge Consultation
    Paused --> Live : Timer Resumed
    Live --> Completed : Timer = 0 / 8-Point Lead Confirmed / Hansoku DQ
    Completed --> [*] : Advance Winner to NextMatchId
```

### 5.5 Activity Diagram: WKF Kata Score Calculation & Tie-Breaker
```mermaid
flowchart TD
    Start([Start Kata Evaluation]) --> Collect[Collect 5 or 7 Judge Scores between 5.0 and 10.0]
    Collect --> Sort[Sort Scores Ascending]
    Sort --> Drop[Identify Lowest Score and Highest Score]
    Drop --> Sum[Sum Remaining Middle Scores -> FinalScore]
    Sum --> TieCheck{Is FinalScore Tied with Another Competitor?}
    TieCheck -- No --> Rank([Assign Final Ranking])
    TieCheck -- Yes --> LowCheck{Compare DroppedLow Scores}
    LowCheck -- Higher Wins --> Rank
    LowCheck -- Still Tied --> HighCheck{Compare DroppedHigh Scores}
    HighCheck -- Higher Wins --> Rank
    HighCheck -- Still Tied --> TieKata([Flag for Tie-Breaker Kata Round])
```

---

## 6. Interface, Input/Output & Real-Time Contract Design

### 6.1 REST API Endpoint Matrix
All endpoints (except `/api/auth/login` and `/api/auth/refresh`) require `Authorization: Bearer <token>`.

| Group | Method & Route | Allowed Roles | Purpose |
| :--- | :--- | :--- | :--- |
| **Auth** | `POST /api/auth/login` | Public | Returns JWT Access Token, Refresh Token, and User Role/Branches |
| **Branches** | `GET / POST / PUT /api/branches` | ChiefInstructor | Manage dojo branches and soft-delete status |
| **Students** | `GET / POST / PUT /api/students` | Chief, BranchInst* | CRUD students (*filtered to assigned branch for BranchInst) |
| **Students** | `GET /api/students/{id}/id-card` | Chief, BranchInst, Parent* | Downloads QuestPDF Dojo ID card with embedded QR code |
| **Attendance** | `POST /api/attendance/bulk` | Chief, BranchInst* | Saves one-tap daily attendance batch |
| **Attendance** | `POST /api/attendance/qr-checkin` | Chief, BranchInst* | Marks student present by scanning `DojoIdNumber` |
| **Attendance** | `GET /api/attendance/absentee-alerts` | Chief, BranchInst* | Lists students with $\ge N$ consecutive absences |
| **Grading** | `GET /api/grading/eligible-students` | Chief, BranchInst* | Computes students meeting class & month thresholds |
| **Grading** | `PUT /api/grading/candidates/{id}/scores` | Chief, BranchInst* | Updates Kihon, Kata, Kumite, Fitness scores |
| **Grading** | `POST /api/grading/exams/{id}/finalize` | ChiefInstructor | Promotes passing candidates & locks exam |
| **Grading** | `GET /api/grading/candidates/{id}/certificate` | Chief, Parent* | Downloads official PDF belt promotion certificate |
| **Fees** | `POST /api/fees/generate-monthly` | ChiefInstructor | Triggers monthly tuition invoice generation |
| **Fees** | `POST /api/fees/invoices/{id}/pay` | Chief, BranchInst* | Marks paid, assigns receipt number, logs audit |
| **Fees** | `GET /api/fees/invoices/{id}/receipt` | Chief, BranchInst, Parent* | Downloads official PDF fee receipt |
| **Tournament** | `POST /api/tournaments/{id}/generate-brackets` | ChiefInstructor | Groups athletes & creates single-elimination matches |
| **Portal** | `GET /api/portal/me/summary` | Student/Parent | Returns child attendance %, belt progress, upcoming matches |
| **Notices** | `GET / POST / DELETE /api/announcements` | All (GET), Chief (POST/DEL) | Academy-wide and branch-specific announcements |

### 6.2 SignalR Hub Contract (`/hubs/tournament`)

#### Client-to-Server Methods
* `JoinRingGroup(string ringName)` — Subscribes tablet/TV to a specific tatami ring.
* `SendKumiteAction(string ringName, Guid matchId, KumiteActionDto action)` — Dispatches scoring (`IPPON`, `WAZA_ARI`, `YUKO`, `UNDO`), `TOGGLE_SENSHU`, `ADD_PENALTY`, or `TIMER_START`/`PAUSE`/`RESET`.
* `SubmitKataScore(string ringName, Guid performanceId, int judgeIndex, decimal score)` — Submits an individual judge's score.

#### Server-to-Client Events & Payload Schema
* **`ReceiveKumiteState(KumiteStateDto)`:**
```json
{
  "matchId": "c9a8d2e1-...",
  "ringName": "Tatami-1",
  "categoryName": "Junior Boys Kumite -50kg",
  "aka": { "name": "Arjun Nair", "score": 8, "senshu": true, "penalties": ["Chukoku"] },
  "ao": { "name": "Rohan Menon", "score": 0, "senshu": false, "penalties": [] },
  "timer": { "isRunning": false, "remainingMs": 64200, "serverTimestampUtc": "2027-02-10T10:15:30Z" },
  "mercyRuleTriggered": true,
  "status": "Live"
}
```
* **`ReceiveKataScores(KataStateDto)`:** Broadcasts individual judge scores, flags `droppedHighIndex` and `droppedLowIndex`, and publishes `finalScore`.

### 6.3 Input & Output Design Standards
* **Mobile Input Design (Dojo Floor):**
  * Attendance toggles and Kumite scoring buttons must enforce a minimum touch target of `48px x 48px` (`min-h-12`) with clear color contrast (Red `#DC2626` for Aka, Blue `#2563EB` for Ao, Green `#16A34A` for Present).
  * All forms validate inputs client-side (React) and server-side (DataAnnotations/FluentValidation).
* **Document Output Design (QuestPDF):**
  * **Dojo ID Card:** CR80 card ratio (`85.6mm x 54mm`), academy header, student photo, `DojoIdNumber`, current belt color bar, emergency phone, and QRCoder PNG.
  * **Fee Receipt:** A5/A4 layout, academy letterhead, sequential `ReceiptNumber`, student name & branch, fee type, amount paid, payment method, date, and digital verification footer.
  * **Belt Promotion Certificate:** A4 Landscape, decorative border, student name, newly achieved Kyu/Dan belt rank, exam date, `CertificateSerialNumber`, and Chief Instructor's digital signature image.
* **TV / Projector Output Design (`/tv/ring/{ringName}`):**
  * Full-viewport (`100vw x 100vh`), pitch-black AMOLED background (`#000000`), zero navigation chrome, oversized tabular numerals (`Barlow Condensed`, `tabular-nums`) for scores and countdown timer, and high-visibility Senshu and penalty indicators.

---

## 7. Algorithmic & Business Logic Design

### 7.1 Automatic Belt Exam Eligibility
Let $C_{\text{att}}$ be the count of `Present` attendance records for a student strictly after `LastGradingDate` (or `JoinDate` if never graded), and let $M_{\text{elapsed}}$ be the completed months since that date. For the next belt rank $B_{\text{next}}$ (where `OrderIndex` $= \text{CurrentBelt.OrderIndex} + 1$):

$$\text{IsEligible} = \left( C_{\text{att}} \ge B_{\text{next}}.\text{MinClassesRequired} \right) \land \left( M_{\text{elapsed}} \ge B_{\text{next}}.\text{MinMonthsRequired} \right)$$

### 7.2 WKF Kata Score Calculation
Given an array of $k$ judge scores $S = [s_1, s_2, \dots, s_k]$ where $k \in \{5, 7\}$ and $5.0 \le s_i \le 10.0$:
1. Sort $S$ in ascending order: $s_{(1)} \le s_{(2)} \le \dots \le s_{(k)}$.
2. Drop the minimum $s_{\text{low}} = s_{(1)}$ and maximum $s_{\text{high}} = s_{(k)}$.
3. Compute the final score:
   $$\text{FinalScore} = \sum_{i=2}^{k-1} s_{(i)}$$
4. **Tie-Breaker Comparator:** Compare $(\text{FinalScore}, s_{\text{low}}, s_{\text{high}})$ lexicographically in descending order.

### 7.3 Kumite Scoring & Mercy Rule
For each competitor $x \in \{\text{Aka}, \text{Ao}\}$:
$$\text{Score}_x = 3 \cdot N_{\text{Ippon}} + 2 \cdot N_{\text{Waza-ari}} + 1 \cdot N_{\text{Yuko}}$$
* **8-Point Lead Trigger:** Whenever a score updates, evaluate:
  $$|\text{Score}_{\text{Aka}} - \text{Score}_{\text{Ao}}| \ge 8$$
  If true, set `mercyRuleTriggered = true` and prompt the scorekeeper to confirm match victory.
* **Match-End Winner Resolution (when timer hits `0`):**
  1. Higher $\text{Score}_x$ wins.
  2. If $\text{Score}_{\text{Aka}} = \text{Score}_{\text{Ao}}$, the competitor holding `Senshu = true` wins.
  3. If neither holds Senshu, trigger **Hantei** (referee flag decision input).

### 7.4 Single-Elimination Bracket Generation with Byes
Given $N \ge 2$ registered athletes in a category:
1. Compute the next power of 2: $P = 2^{\lceil \log_2 N \rceil}$.
2. Number of first-round **Byes**: $B = P - N$.
3. Total rounds: $R = \log_2 P$.
4. Assign the top $B$ seeded athletes directly to Round 2 slots; pair the remaining $N - B$ athletes into Round 1 matches, linking each match's `NextMatchId` to its parent Round 2 match.

---

## 8. Security, Error Handling & Non-Functional Design

### 8.1 Security Design (Three-Tier)
* **Application Layer:**
  * Short-lived JWT Access Tokens (15–30 minutes) paired with HttpOnly/secure Refresh Tokens.
  * Custom ASP.NET Core `IAuthorizationHandler` (`BranchScopeRequirement`) ensures a `BranchInstructor` can never read or mutate student, attendance, or fee records belonging to another branch—even if they manipulate route/query IDs.
  * Strict CORS whitelist allowing only the deployed Vercel frontend origin.
* **Database Layer:**
  * Exclusive use of EF Core parameterized queries to eliminate SQL injection.
  * Least-privilege PostgreSQL role with SSL/TLS enforced (`SSL Mode=Require`).
* **OS / Container Layer:**
  * Production `Dockerfile` executes the .NET runtime under a dedicated non-root Linux user (`USER app`).
  * All secrets (`JWT_SECRET`, `CONNECTION_STRING`) injected exclusively via cloud environment variables.

### 8.2 Standardized Error Handling
A global ASP.NET Core exception-handling middleware catches unhandled exceptions and returns standardized **RFC 7807 `ProblemDetails`** JSON responses (`status`, `title`, `detail`, `traceId`), preventing stack traces or internal SQL errors from leaking to clients in production.

### 8.3 Reliability & Performance Targets
* **Real-Time Latency:** SignalR scoreboard updates propagate from controller to TV display in $< 300\text{ ms}$ on standard Wi-Fi/4G connections.
* **Reconnection Resilience:** `@microsoft/signalr` configured with `.withAutomaticReconnect()`. Upon reconnection, the client calls `JoinRingGroup(ringName)` and immediately receives the latest persisted `MatchStateJson` from PostgreSQL so no points or timer seconds are lost during network drops.
* **Transactional Integrity:** Multi-step financial (`MarkInvoicePaid`) and grading (`FinalizeExam`) operations execute inside explicit EF Core database transactions (`BeginTransactionAsync`).