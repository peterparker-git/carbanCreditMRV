# Project Progress & Memory Log

This document tracks completed milestones, verified commands, architecture decisions, and remaining tasks across development sessions.

---

## Session 1: Day 1 Scaffold

**Date:** 2026-10-13  
**Milestone:** Day 1 — Application Foundation (Scaffold React/Vite frontend and Express backend; verify communication)

### What Works & Verification Results
- [x] Node.js (`v22.17.0`) and npm (`11.8.0`) verified in environment.
- [x] Backend dependencies installed cleanly (`added 71 packages, 0 vulnerabilities`).
- [x] Frontend dependencies installed cleanly (`added 63 packages`).
- [x] Frontend builds with zero errors (`vite build` completed in 1.07s).
- [x] Backend server running on `http://localhost:5000`.
- [x] Direct endpoint check via `Invoke-RestMethod -Uri http://localhost:5000/api/health` passed.
- [x] Vite dev proxy check via `Invoke-RestMethod -Uri http://localhost:3000/api/health` passed.
- [x] Live browser verification confirmed initial connection and retry button.

---

## Session 2: Day 2 — MongoDB Persistence & Project Registration

**Date:** 2026-10-13  
**Milestone:** Day 2 — Database Persistence (Connect MongoDB, implement Project schema, POST/GET API, React registration form, and persistent project list)

### What Works & Verification Results
- [x] **MongoDB Verification:** Windows Service `MongoDB` is installed, active, and listening on `127.0.0.1:27017` (`TcpTestSucceeded : True`).
- [x] **Mongoose Integration:** Added `mongoose` to backend dependencies (`added 19 packages, 0 vulnerabilities`).
- [x] **Database Module & Env:** Created `backend/config/db.js` with timeout handling and honest connection reporting. Created `backend/.env` with `MONGO_URI=mongodb://127.0.0.1:27017/mrv_carbon_demo`.
- [x] **Project Schema & Model:** Created `backend/models/Project.js`.
- [x] **Backend API Endpoints:** `GET /api/health`, `POST /api/projects`, `GET /api/projects`.
- [x] **Frontend UI & Persistence:** Created registration form and project listing; confirmed MongoDB persistence.

---

## Session 3: Day 3 — Shared-Project Workflow & Contributor Submissions

**Date:** 2026-10-13  
**Milestone:** Day 3 — Product Concept Refactor (Shared project folder model, draft/publish lifecycle, and linked contributor submissions)

### What Works & Verification Results
- [x] **Project Model Extended (`backend/models/Project.js`):** Supported `status` (`draft`, `published`, `closed`), `eligibilityRules`, `requiredEvidence`, `boundary` (GeoJSON), `boundaryVersion`.
- [x] **Submission Model Created (`backend/models/Submission.js`):** Linked to `Project`, tracking statuses.
- [x] **Backend API Endpoints:** `GET /api/projects?status=published`, `PATCH /api/projects/:id/publish`, `POST /api/projects/:projectId/submissions`.
- [x] **Frontend Refactor:** Tabbed Contributor Directory vs NGO Admin Workspace.

---

## Session 4: Day 4 — Local Evidence Image Uploads

**Date:** 2026-10-13  
**Milestone:** Day 4 — Local Image Uploads & Metadata Persistence (Multer upload middleware, server-side validation, static serving, frontend multi-image preview, and evidence galleries)

### What Works & Verification Results
- [x] **Upload Middleware & Storage (`backend/middleware/upload.js`):** Multer storage in `backend/uploads/` with safe filenames and 5 MB / 5-image limits.
- [x] **Submission Model Update (`backend/models/Submission.js`):** Defined typed subdocuments in `evidenceFiles`.
- [x] **Frontend Multi-Image Selector & Gallery:** Immediate previews with remove buttons; persistent gallery on submission cards.

---

## Session 5: Day 5 — NGO/Admin Submission Review Workflow

**Date:** 2026-10-13  
**Milestone:** Day 5 — Review Decision Workflow (Global submission auditing, approval, rejection with mandatory reason, field review flagging, and review notes)

### What Works & Verification Results
- [x] **Submission Model Extended (`backend/models/Submission.js`):**
  - Updated `reviewStatus` enum to `['pending', 'approved', 'rejected', 'field_review']`.
  - Added `reviewNote`: optional/required string for decision notes and rejection reasons.
  - Added `reviewedAt`: timestamp recorded at decision time.
  - Added `reviewedBy`: string indicating reviewer identity (`NGO Reviewer (Demo)`).
- [x] **Backend API Endpoints:**
  - `GET /api/submissions`: returns all submissions across projects with populated `projectId` (`name`, `location`, `status`), sorted newest first; supports `?reviewStatus=...` filter.
  - `PATCH /api/submissions/:id/review`:
    - Validates status is `approved`, `rejected`, or `field_review`.
    - Enforces that `rejected` decisions must include a non-empty `reviewNote` (rejection reason), returning `400 Bad Request` if omitted.
    - Returns `404 Not Found` for nonexistent submissions.
    - Returns `400 Bad Request` for invalid statuses.
    - Records `reviewedAt` timestamp, preserves existing evidence files, coordinates, AI status, and location status.
- [x] **Frontend Review Dashboard (`frontend/src/App.jsx` & `frontend/src/index.css`):**
  - Added dedicated navigation tab: **NGO Review Dashboard**.
  - Review status filters: `All`, `Pending`, `Field Review`, `Approved`, `Rejected` with live counts.
  - Submissions cards display project name, contributor handle, activity description, attached evidence photo gallery, coordinates, and status badges.
  - Review action buttons:
    - **✓ Approve Submission**: saves approval status with optional note.
    - **✕ Reject Submission**: requires rejection reason input before confirmation.
    - **🔍 Flag for Field Review**: provides note input for ground audit instructions.
  - Loading states prevent duplicate clicks while an update is in progress.
  - Displays decision history box with reviewer identity, decision date, and review note.
- [x] **Build & API Verification:**
  - Frontend production build succeeded (`vite build` finished in 732ms with 0 errors).
  - Backend API tested via Node script:
    - `GET /api/submissions`: returned all submissions with populated project details.
    - Rejection without reason: rejected with `400 Bad Request` (`"A rejection reason is required when rejecting a submission."`).
    - Rejection with reason: succeeded with `200 OK`, saved `reviewNote`.
    - Flag for field review: succeeded with `200 OK`, status set to `field_review`.
    - Approval: succeeded with `200 OK`, status set to `approved`.
    - Invalid status: rejected with `400 Bad Request` (`"Invalid review status..."`).
    - Non-existent submission ID: rejected with `404 Not Found`.
  - Live browser agent verified end-to-end:
    - Rejection validation error displayed on empty reject attempt.
    - Entered `"Evidence photos missing required sapling tags."` &rarr; status badge updated to `rejected`.
    - Flagged for field review with note `"Irregular tree spacing observed on slope; ground audit required."` &rarr; status badge updated to `field_review`.
    - Page reload (`F5`) confirmed all decisions, notes, and counts persisted directly from MongoDB.

### Project Structure Created / Modified
```text
CODE/
├── DAY1_PROJECT_GUIDE.md     # Reference guide and multi-week roadmap
├── PROGRESS.md               # Updated with Session 5 memory log
├── README.md                 # Updated with Day 5 review workflow and endpoints
├── .gitignore                # Git ignore rules
├── backend/
│   ├── .env                  # Local MongoDB connection URI (ignored by git)
│   ├── .env.example          # Sample environment config placeholder
│   ├── package.json          # Express, CORS, dotenv, mongoose, multer
│   ├── server.js             # API with /api/submissions and /api/submissions/:id/review
│   ├── config/
│   │   └── db.js             # Mongoose connection manager
│   ├── middleware/
│   │   └── upload.js         # Multer configuration & disk cleanup
│   ├── models/
│   │   ├── Project.js        # Project schema and model
│   │   └── Submission.js     # Extended with reviewNote, reviewedAt, reviewedBy, field_review
│   └── uploads/              # Local evidence image uploads
└── frontend/
    ├── .env.example          # Frontend env config
    ├── index.html            # Main HTML entry point
    ├── package.json          # React, Vite
    ├── vite.config.js        # Vite config with /api and /uploads dev proxies
    └── src/
        ├── App.jsx           # App with Contributor, Project Admin, and NGO Review Dashboard tabs
        ├── index.css         # Styling for review panel, decision dialogs, and badges
        └── main.jsx          # React DOM entry point
```

### Constraints Honored
- No AI image classification, Python, blockchain, Solidity, Hardhat, token issuance, IPFS, geolocation, polygon validation, or demo scenario buttons added today.
- No fake AI predictions or fake carbon-credit quantities generated.
- No insecure authentication claims made; explicitly presented as prototype demo workflow.
- All Day 1–4 features preserved intact.

### Known Issues & Unresolved Items
- None. Day 5 acceptance criteria are 100% satisfied and verified.

---

## Session 6: Day 6 — Demo Scenario Buttons

**Date:** 2026-10-15  
**Milestone:** Day 6 — Demo Scenarios Panel (5 functional scenario buttons, synthetic local evidence assets, duplicate click protection, simulation transparency, and safe demo data cleanup)

### What Works & Verification Results
- [x] **Synthetic Demo Evidence Assets:**
  - Generated standalone local PNG assets with clear visual labels and banners: `valid-sapling-proof.png`, `multi-proof-1-soil-prep.png`, `multi-proof-2-planting.png`, `multi-proof-3-canopy.png`, `simulated-boundary-photo.png`, `unclear-glare-evidence.png`, and `invalid-sample-document.txt`.
  - Stored in `frontend/public/demo-assets/` and `backend/sample_assets/`.
  - Zero runtime dependence on external URLs or internet connection.
- [x] **Backend API & Submission Model Extensions:**
  - `backend/models/Submission.js`: added optional `isDemo` (`Boolean`, default `false`) and `demoScenarioId` (`String`, default `null`).
  - `backend/server.js`: updated `POST /api/projects/:projectId/submissions` to ingest `isDemo` and `demoScenarioId`.
  - `backend/server.js`: implemented `DELETE /api/submissions/demo` to delete only submissions with `isDemo: true`, while safely removing associated uploaded evidence files from disk. Real contributor submissions are strictly preserved.
- [x] **Scenario 1: Valid Evidence Submission:**
  - Real database record created for published project Cauvery Basin.
  - Realistic activity description with 1 valid photo attached (`valid-sapling-proof.png`).
  - Initial `reviewStatus: pending`, `aiStatus: not_started`, `locationCheckStatus: not_checked`.
- [x] **Scenario 2: Multiple Evidence Photos:**
  - Real database record created with 3 distinct synthetic photos (`multi-proof-1-soil-prep.png`, `multi-proof-2-planting.png`, `multi-proof-3-canopy.png`).
  - Upload verified under the 5-photo maximum and 5 MB size limit.
- [x] **Scenario 3: Outside-Boundary Scenario (Simulated):**
  - Deliberate outside coordinates (`12.9716, 77.5946 - Bangalore Urban` vs Wayanad/Cauvery reserve).
  - Explicitly marked as simulated in UI and description; real backend `locationCheckStatus` honestly remains `not_checked` (no fabricated GIS polygon validation claims).
- [x] **Scenario 4: Unclear Evidence / Field Review:**
  - Obscured photo simulation (`unclear-glare-evidence.png`).
  - Created as `pending` with `aiStatus: not_started` (no fake AI predictions invented).
  - Direct demo action and review dashboard interaction successfully updated status to `field_review` with auditor note and timestamp via `PATCH /api/submissions/:id/review`.
- [x] **Scenario 5: Invalid Evidence (Backend Validation):**
  - Transmits unsupported `.txt` document directly to the live upload endpoint.
  - Real Express & Multer middleware intercepted the file, returned `HTTP 400 Bad Request` (`Unsupported file type: invalid-sample-document.txt. Only JPEG, PNG, and WebP images are allowed.`).
  - Zero invalid files or records stored in the database.
- [x] **Duplicate Protection & Concurrency Safety:**
  - All buttons display loading states and disable during execution.
  - Pre-flight check detects if a scenario record already exists for the project and warns the user with the existing submission ID rather than creating duplicate records.
- [x] **NGO Review Dashboard Synchronization:**
  - Demo scenario submissions immediately appear in the NGO Review Dashboard with distinct badges (`Demo: valid evidence`, `Demo: multiple photos`, `⚠ Simulated Boundary Case`, etc.).
  - Direct `Inspect in NGO Review Dashboard` buttons provide instant navigation.
- [x] **Safe Demo Data Cleanup:**
  - Confirmed deletion dialog before calling `DELETE /api/submissions/demo`.
  - Cleaned up demo records while verifying all ordinary user submissions remained completely intact.
- [x] **Build & Automated Testing:**
  - `vite build` completed in 1.52s with 0 errors.
  - Live browser subagent completed full end-to-end user flow verification.
  - Standalone automated test script `node backend/test-day6.js` passed all assertions.

### Project Structure Created / Modified
```text
CODE/
├── DAY1_PROJECT_GUIDE.md     # Multi-week roadmap
├── PROGRESS.md               # Updated with Session 6 log
├── README.md                 # Updated with Day 6 Demo Scenarios documentation
├── backend/
│   ├── models/
│   │   └── Submission.js     # Added isDemo and demoScenarioId fields
│   ├── server.js             # Added demo params to POST submission and DELETE /api/submissions/demo
│   ├── sample_assets/        # Standalone synthetic evidence images
│   └── test-day6.js          # Automated end-to-end API test suite
└── frontend/
    ├── public/
    │   └── demo-assets/      # Synthetic test PNGs and invalid text file
    └── src/
        ├── App.jsx           # Demo Scenarios panel (Day 6), duplicate prevention, and badges
        └── index.css         # Styling for demo cards, result banners, and simulation pills
```

### Constraints Honored
- No fake AI predictions, fake carbon credit quantities, or fake blockchain transactions created.
- Zero external image dependencies at runtime (all assets local).
- Real backend upload validation strictly tested and never bypassed.
- No polygon validation or geolocation invented; outside-boundary explicitly labelled as simulated.
- Real contributor submissions preserved intact without any destructive global reset.
- All Day 1–5 features preserved.

### Known Issues & Unresolved Items
- None. Day 6 acceptance criteria are 100% satisfied and verified.

### Next Exact Task (Day 7 / Week 2 Milestone)
- Week 1 milestone wrap-up / review, and transition to Week 2 (AI classification service integration).

---

## Session 7A: Role-Based Authentication & Separate Dashboards

**Date:** 2026-11-05  
**Milestone:** Day 7A — Role-Based Authentication & Separate Dashboards (User model, JWT login, role-based authorization for ADMIN, NGO, CONTRIBUTOR, separate role dashboards, protected frontend routing, and regression tests)

### Implemented:
- User model (`backend/models/User.js` with `ADMIN`, `NGO`, `CONTRIBUTOR` roles, email uniqueness, bcrypt password hashing, `comparePassword`, and automatic exclusion of `passwordHash` in JSON representation)
- JWT login and auth middleware:
  - `POST /api/auth/register` (public registration strictly creates `CONTRIBUTOR` accounts; privilege escalation blocked)
  - `POST /api/auth/login` (authenticates credentials, issues signed JWT, returns user info without password hash)
  - `GET /api/auth/me` (returns currently authenticated user identity)
  - `authMiddleware` (validates Bearer token, extracts claims, attaches `req.user`)
  - `requireRole(...roles)` (enforces role-based permissions, returns HTTP 403 Forbidden on violation)
- Role-based authorization & protected APIs:
  - `POST /api/projects`, `PATCH /api/projects/:id`, `PATCH /api/projects/:id/publish`, `PATCH /api/projects/:id/close` -> ADMIN required
  - `POST /api/projects/:projectId/submissions` -> CONTRIBUTOR required
  - `GET /api/submissions` -> NGO or ADMIN required
  - `PATCH /api/submissions/:id/review` -> NGO required
  - `DELETE /api/submissions/demo` -> ADMIN required
  - Unauthenticated requests rejected with HTTP 401
  - Unauthorized roles rejected with HTTP 403
- Demo accounts & seed mechanism:
  - `backend/seed-users.js` safely creates or updates demo credentials using env variables (`DEMO_ADMIN_PASSWORD`, `DEMO_NGO_PASSWORD`, `DEMO_CONTRIBUTOR_PASSWORD`)
  - Demo accounts:
    - Admin: `admin@demo.local` / `admin123`
    - NGO: `ngo@demo.local` / `ngo123`
    - Contributor: `contributor@demo.local` / `contributor123`
- Frontend architecture:
  - `AuthContext` (`frontend/src/context/AuthContext.jsx`) managing session persistence via `localStorage`, token validation via `/api/auth/me`, and automatic 401 interceptor
  - `ProtectedRoute` (`frontend/src/components/ProtectedRoute.jsx`) preventing unauthenticated access (redirects to `/login`) and wrong-role access (redirects to the user's appropriate dashboard)
  - `Navbar` (`frontend/src/components/Navbar.jsx`) displaying user name, role badge, dynamic role-based navigation links, and logout button
  - `LoginPage` (`frontend/src/pages/LoginPage.jsx`) with clean email/password form, quick one-click demo login buttons for Admin, NGO, and Contributor, and error handling
  - `AdminDashboard` (`frontend/src/pages/AdminDashboard.jsx`) showing project creation, draft/published/closed statuses, publish/close actions (contributor submissions removed from admin view)
  - `NgoDashboard` (`frontend/src/pages/NgoDashboard.jsx`) showing submission review queue, status filters, evidence gallery, activity details, and status-aware Review Decision Actions logic:
    - Status-dependent state machine:
      - `pending`: Active review buttons displayed (`✓ Approve Submission`, `🔍 Flag for Field Review`, `✕ Reject Submission`).
      - `field_review`: Targeted audit resolution buttons displayed (`✓ Approve Submission (Audit Satisfied)`, `✕ Reject Submission (Audit Failed)`).
      - `approved` / `rejected`: Redundant active action buttons are hidden once a decision is recorded; displays a clean finalized status indicator (`✓ Review Completed: Approved` / `✕ Review Completed: Rejected`) with an optional `Modify Decision` toggle button for intentional auditor revisions.
  - `ContributorDashboard` (`frontend/src/pages/ContributorDashboard.jsx`) showing published projects, eligibility rules, required evidence types, evidence upload form with image previews, and existing project submissions
  - `DemoScenariosPage` (`frontend/src/pages/DemoScenariosPage.jsx`) preserving all 5 Day 6 demo scenarios (valid evidence, multiple photos, outside boundary simulation, unclear evidence/field review, invalid file validation rejection) with authenticated execution and demo cleanup
  - Protected frontend routes:
    - `/login` -> Login page
    - `/admin`, `/admin/projects`, `/admin/demo` -> Admin Dashboard & Demo scenarios
    - `/ngo`, `/ngo/submissions` -> NGO Review Dashboard
    - `/contributor`, `/contributor/projects`, `/contributor/submissions` -> Contributor Dashboard

### Tests:
- Authentication tests (`backend/test-auth-day7a.js`):
  - Valid login (Admin, NGO, Contributor) -> 200 OK + JWT + user object (passwordHash excluded)
  - Wrong password -> 401 Unauthorized
  - Unknown email -> 401 Unauthorized
  - Missing token -> 401 Unauthorized
  - Invalid token -> 401 Unauthorized
  - Registration role enforcement -> Always creates CONTRIBUTOR (role override attempts ignored)
- Authorization tests (`backend/test-auth-day7a.js`):
  - ADMIN endpoint + ADMIN token -> 201 Created
  - ADMIN endpoint + NGO token -> 403 Forbidden
  - ADMIN endpoint + CONTRIBUTOR token -> 403 Forbidden
  - Contributor submission endpoint + CONTRIBUTOR token -> 201 Created
  - Contributor submission endpoint + NGO token -> 403 Forbidden
  - NGO review endpoint + NGO token -> 200 OK
  - NGO review endpoint + CONTRIBUTOR token -> 403 Forbidden
  - ADMIN demo cleanup + ADMIN token -> 200 OK
  - ADMIN demo cleanup + CONTRIBUTOR token -> 403 Forbidden
- Frontend tests:
  - Route redirection: unauthenticated users redirected to `/login`
  - Wrong-role URL access redirected to own role dashboard
  - Direct URL navigation, refresh state preservation, and logout verified
  - Production build (`npm run build` in `frontend`) passes with 0 errors
- Existing regression tests:
  - Updated `backend/test-day6.js` with authenticated demo accounts
  - All 5 Day 6 scenarios pass with authentic HTTP 201/200/400 responses
  - Safe demo cleanup removes only demo records; ordinary submissions remain 100% intact

### Known Limitations:
- Prototype authentication for demonstration purposes (in-memory/DB credentials; no enterprise OAuth/OIDC/SSO provider)
- No AI image classification model integration yet
- No blockchain or smart contract token issuance yet
- No IPFS decentralised storage yet
- No real GIS polygon validation engine (boundary test is explicitly simulated)
- No real carbon calculation formula yet

---

## Session 7B: End-to-End, API Endpoint & Regression Hardening

**Date:** 2026-11-05  
**Milestone:** Day 7B — Complete End-to-End, API Endpoint & Regression Hardening (Comprehensive automated API test suite, 67 validation points, error-handling hardening, state machine testing, and regression verification)

### Implemented:
- **Comprehensive API Test Suite (`backend/test-day7b-endpoints.js`):**
  - 67 automated assertions covering authentication, authorization, project management, submissions, review workflows, file validation, demo scenarios, demo cleanup, and HTTP method safety.
- **E2E Workflow Verification:**
  - ADMIN: Login &rarr; Create Project (draft) &rarr; Publish Project &rarr; Close Project &rarr; View All Projects.
  - CONTRIBUTOR: Login &rarr; View Published Projects &rarr; Submit Activity Evidence &rarr; Attach Photos &rarr; Verify Multi-Photo Upload &rarr; View Submissions.
  - NGO: Login &rarr; View Submissions Queue &rarr; Inspect Evidence Photos &rarr; Flag for Field Review (with note) &rarr; Resolve Field Review &rarr; Approve / Reject Submission.
- **Review Decision Actions State Machine (`NgoDashboard.jsx`):**
  - `pending` submissions show actionable decision buttons (`✓ Approve`, `🔍 Flag for Field Review`, `✕ Reject`).
  - `field_review` submissions show targeted resolution buttons (`✓ Approve (Audit Satisfied)`, `✕ Reject (Audit Failed)`).
  - `approved` and `rejected` submissions hide active decision buttons and display a locked-in status indicator (`✓ Review Completed: Approved` / `✕ Review Completed: Rejected`) with an optional `Modify Decision` toggle button.
- **Project Configuration Hardening:**
  - Added min/max validation (`[-90, 90]` latitude, `[-180, 180]` longitude) in `models/Project.js` and input validation in `PATCH /api/projects/:id`.
- **Demo Submissions Filter Hardening:**
  - Updated `DELETE /api/submissions/demo` to delete only actual demo scenario submissions (`isDemo: true` or `demoScenarioId != null`), preventing accidental deletion of real submissions made by authenticated demo accounts.
- **Resilient Client Error Handling (`AuthContext.jsx`):**
  - Wrapped `fetch` and `res.json()` in resilient error handlers providing human-readable diagnostics during server outages or proxy disconnections.

### Endpoint Coverage:
Every backend endpoint was tested against authorized, unauthorized, unauthenticated, and malformed requests:

| Method | Endpoint | Authorization | Test Result |
|---|---|---|---|
| `GET` | `/api/health` | Public | **PASS** |
| `POST` | `/api/auth/register` | Public (Restricted to `CONTRIBUTOR`) | **PASS** |
| `POST` | `/api/auth/login` | Public | **PASS** |
| `GET` | `/api/auth/me` | Authenticated (`ADMIN`, `NGO`, `CONTRIBUTOR`) | **PASS** |
| `GET` | `/api/projects` | Authenticated (`ADMIN`, `NGO`, `CONTRIBUTOR`) | **PASS** |
| `GET` | `/api/projects/:id` | Authenticated (`ADMIN`, `NGO`, `CONTRIBUTOR`) | **PASS** |
| `POST` | `/api/projects` | `ADMIN` only | **PASS** |
| `PATCH` | `/api/projects/:id` | `ADMIN` only | **PASS** |
| `PATCH` | `/api/projects/:id/publish` | `ADMIN` only | **PASS** |
| `PATCH` | `/api/projects/:id/close` | `ADMIN` only | **PASS** |
| `POST` | `/api/projects/:projectId/submissions` | `CONTRIBUTOR` only | **PASS** |
| `GET` | `/api/projects/:projectId/submissions` | Authenticated (`ADMIN`, `NGO`, `CONTRIBUTOR`) | **PASS** |
| `GET` | `/api/submissions` | `NGO`, `ADMIN` | **PASS** |
| `PATCH` | `/api/submissions/:id/review` | `NGO` only | **PASS** |
| `DELETE` | `/api/submissions/demo` | `ADMIN` only | **PASS** |
| `GET` | `/uploads/:filename` | Public Static | **PASS** |

### Test Results:
- **Authentication Tests (`backend/test-auth-day7a.js`):** **PASS** (18/18 checks)
- **Day 7B Exhaustive Endpoint Suite (`backend/test-day7b-endpoints.js`):** **PASS** (67/67 assertions)
- **Day 6 Regression Tests (`backend/test-day6.js`):** **PASS** (5/5 scenarios + cleanup + data integrity)
- **Unified Test Runner (`npm test`):** **PASS** (All 3 suites run cleanly in sequence)
- **Frontend Production Build (`npm run build` in `frontend`):** **PASS** (0 build errors)

### Bugs Found & Fixed:
1. **Demo Cleanup Regex Over-Matching:**
   - **Bug:** `DELETE /api/submissions/demo` was deleting real submissions created by `contributor@demo.local`.
   - **Cause:** Filter included `{ contributorId: { $regex: /^Demo Contributor/i } }`, which matched the username of the authenticated demo contributor user.
   - **Fix:** Refined `demoFilter` to strictly match `{ $or: [{ isDemo: true }, { demoScenarioId: { $ne: null } }] }`.
   - **Verification:** Verified that real submissions submitted by `contributor@demo.local` remain completely preserved while test scenario submissions are properly purged.
2. **Review Decision Actions Displaying on Finalized Submissions:**
   - **Bug:** Action buttons (`Approve`, `Flag for Field Review`, `Reject`) remained open even after a submission was approved or rejected.
   - **Cause:** `NgoDashboard.jsx` rendered decision buttons unconditionally.
   - **Fix:** Implemented status-aware rendering (`pending` shows action buttons; `field_review` shows resolution buttons; `approved`/`rejected` displays finalized indicator with an optional `Modify Decision` toggle).
   - **Verification:** Tested in browser; finalized cards now display clean status banners without redundant buttons.
3. **Missing Validation on Project Update (`PATCH /api/projects/:id`):**
   - **Bug:** Invalid coordinates (e.g. `latitude: 999`) or empty locations in update requests bypassed validation.
   - **Cause:** Endpoint directly copied request body fields without range checks.
   - **Fix:** Added schema-level min/max validators in `Project.js` and route-level validation in `server.js`.
   - **Verification:** Automated tests verify invalid coordinates return `HTTP 400 Bad Request`.

### Known Limitations:
- Prototype authentication for demonstration purposes (no external identity provider like OAuth2 / Auth0).
- No AI image classification model integration yet.
- No blockchain or smart contract token issuance yet.
- No IPFS decentralised storage yet.
- Real GIS point-in-polygon verification active via `@turf/boolean-point-in-polygon` (honest limitation: GPS coordinates falling inside polygon verifies spatial boundary compliance, but not physical human presence or non-spoofing).
- No real carbon calculation formula yet.

---

## Session 8: Day 8 — Real GIS Location & Point-in-Polygon Verification

**Date:** 2026-11-18  
**Milestone:** Day 8 — Real Geospatial Location & Point-in-Polygon Verification

### What Works & Verification Results
- [x] **Geospatial Engine Integration:** Installed and integrated `@turf/boolean-point-in-polygon` (`^7.4.0`) and `@turf/helpers` (`^7.4.0`) into backend.
- [x] **Location Verification Service (`backend/services/locationVerificationService.js`):**
  - `validateBoundary(boundary)`: Structural GeoJSON validation ensuring `type === 'Polygon'`, valid linear ring arrays, closed rings (first and last coordinate match), $\ge 4$ coordinate positions, and coordinate bounds (longitude `[-180, 180]`, latitude `[-90, 90]`).
  - `verifyLocation(latitude, longitude, boundary)`: Mathematically verifies coordinate pair against boundary polygon using Turf `booleanPointInPolygon`. Returns structured status (`inside`, `outside`, `not_checked`, `invalid`).
- [x] **Submission Model Extended (`backend/models/Submission.js`):**
  - Updated `locationCheckStatus` enum to `['not_checked', 'inside', 'outside', 'invalid', 'within_boundary', 'outside_boundary']`.
  - Added `locationBoundaryVersion` (type: `Number`, default: `null`) to maintain full version traceability between submission coordinates and the project boundary at time of submission.
- [x] **Project Model & Boundary Version Tracking:**
  - `boundary` (GeoJSON Polygon) and `boundaryVersion` preserved on `Project`.
  - `POST /api/projects`: Validates boundary GeoJSON via `validateBoundary(boundary)` upon creation (rejects malformed boundary with HTTP 400).
  - `PATCH /api/projects/:id`: Automatically increments `boundaryVersion` upon boundary updates and validates new boundary structure.
- [x] **Submission Endpoint Hardening (`POST /api/projects/:projectId/submissions`):**
  - Required coordinates validation: Missing, empty, or out-of-range latitude/longitude rejected with HTTP 400.
  - Real-time Point-in-Polygon calculation: Automatically assigns `locationCheckStatus` as `'inside'` or `'outside'` based on Turf calculation (or `'not_checked'` if project has no boundary).
  - Frontend cannot dictate or spoof `locationCheckStatus`.
  - Outside-boundary submissions return HTTP 201 and are preserved for NGO audit/review (not silently dropped).
  - Records `locationBoundaryVersion` from the project.
- [x] **Admin Project Management UI (`AdminDashboard.jsx`):**
  - Added GeoJSON Polygon textarea with JSON syntax validation.
  - Added "⚡ Load Sample Wayanad Polygon" helper button to quickly populate valid GeoJSON boundaries.
  - Project cards display boundary status (`✓ GeoJSON Polygon (v1)` or `— None`).
- [x] **Contributor Dashboard UI (`ContributorDashboard.jsx`):**
  - Required coordinate input fields with clear indicator flags.
  - Submissions display real status badges: `✓ Inside Boundary` (green), `⚠ Outside Boundary` (warning amber), or `— Loc: not_checked` (gray).
  - Metadata displays coordinates and boundary version (`Boundary v1`).
- [x] **NGO Review Dashboard UI (`NgoDashboard.jsx`):**
  - Submissions display location verification badge: `✓ Inside Boundary` or `⚠ Outside Boundary`.
  - Review actions allow NGO reviewer to inspect outside-boundary submissions and either flag for field review or reject with audit notes.
- [x] **Demo Scenarios Upgraded (`DemoScenariosPage.jsx`):**
  - Scenario 3 upgraded from simulated test to real GIS verification: sends outside-boundary coordinates (`12.9716, 77.5946 - Bangalore`) for Wayanad reserve, verifying real-time evaluation to `locationCheckStatus: "outside"`.
- [x] **Automated Day 8 Test Suite (`backend/test-day8-location.js`):**
  - 12 comprehensive automated tests covering:
    1. Inside boundary submission -> 201 Created (`inside`, version tracked)
    2. Outside boundary submission -> 201 Created (`outside`, retained for review)
    3. Invalid latitude (>90) -> 400 Bad Request
    4. Invalid longitude (<-180) -> 400 Bad Request
    5. Missing coordinates -> 400 Bad Request
    6. Unbounded project -> 201 Created (`not_checked`, boundaryVersion: null)
    7. Malformed GeoJSON boundary on project creation -> 400 Bad Request
    8. Project boundary update increments `boundaryVersion` (1 -> 2), recorded on new submission
    9. Role authorization check (No token: 401, NGO: 403)
    10. Outside boundary submission persisted and queryable by NGO
    11. NGO reviewer can audit and flag outside-boundary submission
    12. GeoJSON `[longitude, latitude]` coordinate ordering strictly enforced
- [x] **Regression & Suite Execution:**
  - `npm test` runs all 4 suites in sequence (`test-auth-day7a.js`, `test-day7b-endpoints.js`, `test-day6.js`, `test-day8-location.js`): **100% PASSED** (0 failures).
  - `npm run build` in `frontend`: **100% PASSED** (0 build errors).




