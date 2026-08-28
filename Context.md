# Student Information System Portal

Welcome to the **Student Information System Portal** project context and documentation. This document serves as the authoritative guide for system architecture, workflows, codebase structure, database schemas, and validation specifications.

---

## 🏛️ System Architecture & Tech Stack

The Student Portal is built as a fast, secure, client-side Single-Page Application (SPA) implementing a **Serverless Architecture** powered by Google Firebase and SheetJS.

- **Frontend Core**: Semantic HTML5 and Vanilla JavaScript (ES Modules format).
- **Styling**: Custom CSS3 utilizing CSS custom properties (variables) to implement a dark-theme **Glassmorphism UI** (blur filters, glowing borders, transparent inputs, responsive grid layouts).
- **Multi-Device Responsiveness**: Adaptive media queries (`<= 768px`, `769px - 1024px`, `> 1024px`) supporting Laptops, Tablets, and Mobile Devices with a mobile menu drawer toggle.
- **Database & Backend**: **Google Cloud Firebase Firestore v12+** (NoSQL document database).
- **Authentication**: **Google Cloud Firebase Authentication** for administrative control center access.
- **Matrix Excel & CSV Marks Engine**: Client-side **SheetJS (`xlsx`)** parsing matrix files (`regNo` vs `Subject` columns) with atomic upserts into Firestore.

---

## 📁 Codebase Directory Map

The workspace contains the following core files:

*   [`index.html`](file:///c:/Student-Portal/index.html): Student verification login portal featuring Date Normalization (`YYYY-MM-DD`, `DD-MM-YYYY`) and a floating Admin access shortcut.
*   [`student-dashboard.html`](file:///c:/Student-Portal/student-dashboard.html): SPA profile & academic dashboard for students. Displays student profile details (including **Batch Year**), progressive marks table, and red font fail mark indicators.
*   [`admin.html`](file:///c:/Student-Portal/admin.html): Administrative Command Center featuring:
    *   **CSV Full Overwrite Import**: Pre-ingestion audit review panel with per-record Accept/Reject controls.
    *   **CSV Partial Merge**: Updates student profile attributes matching via `regNo` or `rollNo`.
    *   **Manual CRUD**:
        *   `Read Record`: Dual-key search (Roll No or 12-digit Reg No) displaying profile card without altering Update form inputs.
        *   `Create Record`: Manually onboard students with all 11 attributes including `Batch`.
        *   `Update Record`: Surgically patch specific profile attributes by Roll No.
        *   `Delete Record`: DOB-verified single record deletion.
    *   **View All Students Directory**: Live database directory table sorted ascending by **Register Number (`regNo`)** displaying all 7 aligned columns (`Roll No`, `Reg No`, `Full Name`, `Batch`, `CGPA`, `Attendance`, `Accommodation`).
    *   **Bulk Marks Ingestion**: SheetJS dropzone supporting `.xlsx`, `.xls`, and `.csv` matrix files for all 7 evaluation phases (`ct1`, `cat1`, `as1`, `ct2`, `cat2`, `as2`, `total`).
    *   **Student Inspector Side-Drawer**: Detailed profile summary and inline pencil edit controls (`✏`) for scores across all 7 evaluation phases.
    *   **Danger Zone**:
        *   Global Phase Purge (`deleteField()`).
        *   Individual Delete (DOB verified).
        *   **Bulk Delete Multiple Students via File** (matching `regNo`/`rollNo` + `dob`).
*   [`marksEngine.js`](file:///c:/Student-Portal/marksEngine.js): Standalone module for SheetJS matrix parsing, fail mark calculation (< 15 CT, < 30 CAT), and progressive dynamic table rendering.
*   [`style.css`](file:///c:/Student-Portal/style.css): Central styling engine defining color tokens, glassmorphism panels, toast notifications, responsive media queries, and fail mark font highlights.

---

## 🗄️ Database Schema (`students` collection)

Records are stored in Firebase Firestore under the collection **`students`**. Every student's document is keyed by their uppercase **Roll Number** (e.g. `/students/24AD010`).

### 1. Document Fields Schema (`/students/{rollNo}`)

| Field Name | Type | Validation Rules | Description |
| :--- | :--- | :--- | :--- |
| `accommodation` | `String` | `"Dayscholar"` or `"Hosteler"` | Accommodations status of student. |
| `address` | `String` | Text string | Full residential postal address. |
| `attendance` | `Number` | Range: `0` to `100` | Percentage of overall attendance. |
| `batch` | `String` | E.g. `"2024-2028"` | Batch Year information. |
| `cgpa` | `Number` | Range: `0.0` to `10.0` | Cumulative Grade Point Average. |
| `dob` | `String` | Normalized string (`YYYY-MM-DD`) | Date of Birth used for verification. |
| `fullName` | `String` | Non-empty text | Student's official complete name. |
| `parentName` | `String` | Text string | Parent or guardian's full name. |
| `parentNumber` | `String` | 10 numerical digits | Phone number of parent or guardian. |
| `phoneNumber` | `String` | 10 numerical digits | Student's primary contact number. |
| `photoUrl` | `String` | Image URI format | URL pointing to student avatar image. |
| `regNo` | `String` | 12 numerical digits | University registration number. |
| `marks` | `Map` | Sub-maps per phase (`ct1`, `cat1`, `as1`, `ct2`, `cat2`, `as2`, `total`) | Nested evaluation scores per subject. |

---

### 2. Marks Sub-Map Schema (`marks.{phase}`)

```json
{
  "marks": {
    "ct1": { "MATHS": 42, "PHYSICS": 48, "CS": 45 },
    "cat1": { "MATHS": 88, "PHYSICS": 92, "CS": 95 },
    "as1": { "MATHS": 10, "PHYSICS": 10, "CS": 10 },
    "total": { "MATHS": 95, "PHYSICS": 98, "CS": 96 }
  }
}
```

---

## ⚙️ Core Engines & Business Rules

1. **Fail Score Threshold Rules**:
   - `CT1` and `CT2`: Score < **15** (out of 50) $\to$ Red font color (`color: var(--danger)` / `#ff453a`).
   - `CAT1` and `CAT2`: Score < **30** (out of 100) $\to$ Red font color (`color: var(--danger)` / `#ff453a`).

2. **Date Normalization Engine (`normalizeDate(str)`)**:
   - Standardizes date formats (`DD-MM-YYYY`, `YYYY-MM-DD`, `DD/MM/YYYY`, `DD.MM.YYYY`) into a canonical `YYYY-MM-DD` ISO string.

3. **Register Number Formatter (`formatRegNo(val)`)**:
   - Converts scientific exponential notation strings (e.g. `"3.11124E+11"`) from Excel exports into full 12-digit numbers (`"311124242012"`).

4. **In-Memory RegNo $\to$ RollNo Resolution Engine (`buildRegNoMap()`)**:
   - Constructs an in-memory lookup index `{ [regNo]: rollNo }` at runtime, enabling CSV/Excel files keyed by `RegNo` to target the correct Firestore `RollNo` document ID.
