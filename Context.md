# Student Information System Portal

Welcome to the **Student Information System Portal** project context and documentation. This document serves as the authoritative guide for system architecture, codebase directory mapping, database schemas, core business engines, component interactions, security practices, and validation specifications.

---

## 🏛️ System Architecture & Tech Stack

The Student Portal is engineered as a high-performance, secure, responsive Single-Page Application (SPA) implementing a **Serverless Architecture** powered by Google Cloud Firebase and SheetJS.

- **Frontend Core**: Semantic HTML5 and Vanilla JavaScript (ES Modules format). No third-party UI framework dependencies.
- **Styling**: Custom CSS3 utilizing CSS custom properties (tokens) implementing a futuristic **Glassmorphism Dark Theme** (backdrop blur filters, radial gradients, glowing borders, custom scrollbars, and responsive grid systems).
- **Multi-Device Responsiveness**: Adaptive media query breakpoints (`<= 768px`, `769px - 1024px`, `> 1024px`) supporting mobile devices, tablets, laptops, and desktop displays with mobile navigation drawer toggles.
- **Database & Backend**: **Google Cloud Firebase Firestore v12+** (NoSQL document database).
- **Authentication**:
  - **Students**: Session-based Roll No + Date of Birth verification (`sessionStorage`).
  - **Admins**: **Google Cloud Firebase Authentication v12+** (`signInWithEmailAndPassword`) protecting the Administrative Command Center.
- **Matrix Excel & CSV Marks Engine**: Client-side **SheetJS (`xlsx` v0.18.5)** parsing matrix files (`regNo` / `rollNo` vs `Subject` columns) with atomic upserts into Firestore and sync to client-side `localStorage`.

---

## 📁 Codebase Directory Map

The repository consists of the following core files and test dataset packages:

*   [`firebase-config.js`](file:///c:/Student-Portal/firebase-config.js): Centralized ES module exporting `firebaseConfig` object (API Key, Auth Domain, Project ID, Storage Bucket, Messaging Sender ID, App ID, Measurement ID).
*   [`index.html`](file:///c:/Student-Portal/index.html): Student authentication login portal featuring:
    *   Roll Number & DOB verification against Firestore.
    *   Date Normalization Engine (`normalizeDate`) standardizing `YYYY-MM-DD`, `DD-MM-YYYY`, `DD/MM/YYYY`, `DD.MM.YYYY`.
    *   Session token persistence in `sessionStorage` (`isLoggedIn`, `activeRollNo`).
    *   Fixed floating Admin FAB button (`#adminFab`) navigating to command center.
    *   Non-blocking toast notification telemetry (`showToast`).
*   [`student-dashboard.html`](file:///c:/Student-Portal/student-dashboard.html): Pure SPA student profile and academic performance dashboard (Read-Only):
    *   **Auth Guard**: Bounces unauthenticated sessions back to `index.html`.
    *   **Persistent Header**: Displays ticking live clock (`#liveClock`) and tab navigation (`Profile` vs `My Marks`).
    *   **Profile View**: Displays student avatar (with automatic `ui-avatars.com` fallback generator), quick stats grid (CGPA, Attendance, DOB, dynamically computed Age `calcAge`), and full student attributes list including **Batch Year**.
    *   **My Marks View**: Progressive matrix table renderer (`renderProgressiveMarksTable`) dynamically displaying published evaluation phase columns (`ct1`, `cat1`, `as1`, `ct2`, `cat2`, `as2`, `total`) with red font fail score indicators (< 15 CT, < 30 CAT). Real-time refresh button (`loadMarksOnce(true)`).
*   [`admin.html`](file:///c:/Student-Portal/admin.html): Comprehensive Administrative Command Center featuring:
    *   **Firebase Authentication Gate**: `#loginGate` overlay requiring admin email/password before revealing the application shell (`#adminApp`).
    *   **Data Quality & Missing Attribute Audit Banner**: `#auditAlertContainer` displaying persistent alerts for missing non-critical attributes (e.g. Phone, Address, Parent Info, Photo URL, DOB) across imported records with individual and bulk Accept & Dismiss controls.
    *   **CSV Full Overwrite Import**: CSV file parser scanning all 10 student attributes with a interactive Pre-Ingestion Audit Review Panel (`#overwriteReviewContainer`) for per-record Accept/Reject controls before committing to Firestore via `setDoc`.
    *   **CSV Partial Merge Import**: Sparse field patching via `setDoc(docId, patch, { merge: true })` matching records by 12-digit `regNo` with Firestore fallback query.
    *   **Manual CRUD Section**:
        *   `Read Record`: Dual-key search (Roll No or 12-digit Reg No) displaying an inline profile summary card without altering input form states.
        *   `Create Record`: Field-validated student onboarding with automatic missing attribute audit registration.
        *   `Update Record`: Attribute patching by Roll No.
        *   `Delete Record`: Single record removal with mandatory DOB verification.
    *   **View All Students Directory**: Live database directory table sorted ascending by 12-digit **Register Number (`regNo`)** with clickable rows that trigger the inspector.
    *   **Bulk Marks Ingestion**: SheetJS dropzone supporting `.xlsx`, `.xls`, and `.csv` matrix files for all 7 evaluation phases (`ct1`, `cat1`, `as1`, `ct2`, `cat2`, `as2`, `total`).
    *   **Student Inspector Side-Drawer**: Slide-over panel (`#sideDrawer`) providing complete student summary and inline pencil edit controls (`✏`) for surgical score modifications using Firestore dot-notation (`marks.${phase}.${subject}`).
    *   **Danger Zone**: Global Marks Phase Purge (`deleteField()`) requiring security phrase confirmation (`DELETE {PHASE}`) and DOB-verified student deletion.
    *   **Automatic Input Reset & UI Refresher**: Central `refreshAdminUI(actionType)` function clearing inputs, hiding review panels, and updating live tables post-operation.
*   [`marksEngine.js`](file:///c:/Student-Portal/marksEngine.js): Standalone ES module for SheetJS matrix parsing, subject column extraction (filtering out `METADATA_HEADERS`), RegNo-to-RollNo resolution, Firestore upserting, `localStorage` caching (`studentMarksDB`), and dynamic progressive table rendering.
*   [`style.css`](file:///c:/Student-Portal/style.css): Central design engine defining CSS tokens (`:root`), glassmorphism panels (`.glass-panel`), toast notifications (`.toast`), matrix tables (`.matrix-table`), phase badges (`.phase-badge`), red fail score highlights (`.score-fail`), side-drawer (`.side-drawer`), audit alert cards (`.audit-card`), dropzones (`.csv-drop-zone`), and responsive media queries.
*   [`test_datasets/`](file:///c:/Student-Portal/test_datasets): Comprehensive CSV test suite containing sample datasets for validation:
    *   `01_full_student_overwrite_import.csv`: Full student onboarding dataset.
    *   `02_partial_merge_update.csv`: Partial attribute patch dataset.
    *   `03_marks_ct1.csv` to `09_marks_total.csv`: Evaluation phase marks matrix datasets for CT1, CAT1, AS1, CT2, CAT2, AS2, and TOTAL.
    *   `10_bulk_delete_students.csv`: Bulk student record deletion test file.

---

## 🗄️ Database Schema (`students` collection)

Records are stored in Firebase Firestore under the collection **`students`**. Every student's document is keyed by their uppercase **Roll Number** (e.g., `/students/24AD010`).

### 1. Document Fields Schema (`/students/{rollNo}`)

| Field Name | Type | Validation & Range Rules | Description |
| :--- | :--- | :--- | :--- |
| `accommodation` | `String` | `"Dayscholar"` or `"Hosteler"` | Accommodation status of student. |
| `address` | `String` | Non-empty text string | Residential postal address. |
| `attendance` | `Number` | Range: `0` to `100` | Overall attendance percentage. |
| `batch` | `String` | Format: e.g. `"2024-2028"` | Batch Year information. |
| `cgpa` | `Number` | Range: `0.00` to `10.00` | Cumulative Grade Point Average. |
| `dob` | `String` | ISO Normalized (`YYYY-MM-DD`) | Date of Birth used for verification. |
| `fullName` | `String` | Non-empty text | Official full student name. |
| `parentName` | `String` | Text string | Parent or guardian's full name. |
| `parentNumber` | `String` | Exactly 10 numerical digits | Phone number of parent/guardian. |
| `phoneNumber` | `String` | Exactly 10 numerical digits | Student's contact phone number. |
| `photoUrl` | `String` | Valid Image URI format | Direct link to student photo avatar. |
| `regNo` | `String` | Exactly 12 numerical digits | University registration number. |
| `marks` | `Map` | Sub-maps per phase (`ct1`, `cat1`, `as1`, `ct2`, `cat2`, `as2`, `total`) | Nested subject evaluation scores. |

---

### 2. Marks Sub-Map Schema (`marks.{phase}`)

Evaluation phase scores are stored as nested maps under the `marks` field:

```json
{
  "marks": {
    "ct1": { "MATHS": 42, "PHYSICS": 48, "CS": 45 },
    "cat1": { "MATHS": 88, "PHYSICS": 92, "CS": 95 },
    "as1": { "MATHS": 10, "PHYSICS": 10, "CS": 10 },
    "ct2": { "MATHS": 40, "PHYSICS": 45, "CS": 41 },
    "cat2": { "MATHS": 85, "PHYSICS": 89, "CS": 90 },
    "as2": { "MATHS": 10, "PHYSICS": 10, "CS": 10 },
    "total": { "MATHS": 95, "PHYSICS": 98, "CS": 96 }
  }
}
```

---

## ⚙️ Core Engines & Business Rules

1. **Fail Score Threshold Rules**:
   - **Concept Tests (`ct1`, `ct2`)**: Score < **15** (out of 50) $\to$ Fail highlight (`.score-fail`, `color: var(--danger)` / `#ff453a`).
   - **Continuous Assessment Tests (`cat1`, `cat2`)**: Score < **30** (out of 100) $\to$ Fail highlight (`.score-fail`, `color: var(--danger)` / `#ff453a`).

2. **Date Normalization Engine (`normalizeDate(str)`)**:
   - Converts multiple input formats (`DD-MM-YYYY`, `YYYY-MM-DD`, `DD/MM/YYYY`, `DD.MM.YYYY`) into a canonical ISO string (`YYYY-MM-DD`).

3. **Register Number Formatter (`formatRegNo(val)`)**:
   - Converts scientific exponential notation strings (e.g. `"3.11124E+11"`) originating from Excel into canonical 12-digit string representations (`"311124242012"`).

4. **In-Memory RegNo $\to$ RollNo Index Map (`buildRegNoMap()`)**:
   - Queries Firestore to build a runtime lookup index `{ [regNo]: rollNo }`, mapping CSV/Excel matrix rows keyed by 12-digit `regNo` to the corresponding Firestore document ID (`rollNo`).

5. **Data Quality & Missing Attribute Audit Engine**:
   - Scans imported student records for missing attributes (`phoneNumber`, `parentNumber`, `address`, `photoUrl`, `parentName`, `dob`, `regNo`, `batch`).
   - Non-critical missing attributes do not block ingestion; instead, persistent audit alerts (`portal_missing_attr_audit_alerts` in `localStorage`) are generated for administrator review.

6. **Pre-Ingestion CSV Audit & Review Panel**:
   - During Full Overwrite Import, parses CSV data and presents an interactive review panel displaying missing field tags per row, enabling admins to individually or globally accept/reject records prior to database write operations.

7. **Student Inspector Inline Score Modification**:
   - Allows administrators to inspect student profiles via side-drawer (`#sideDrawer`) and edit subject marks inline using Firestore dot-notation (`updateDoc(docRef, { ['marks.phase.subject']: newValue })`).

8. **Global Phase Purge Security Verification**:
   - Protects global marks deletion (`deleteField()`) by requiring admins to select the phase and explicitly type `DELETE {PHASE}` before execution.
