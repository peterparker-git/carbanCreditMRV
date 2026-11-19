# AI-Assisted Blockchain Framework for MRV-Based Carbon Credit Issuance

Prototype demonstrating an end-to-end Monitoring, Reporting, and Verification (MRV) workflow with AI-assisted evidence review, human verification, and blockchain record-keeping.

---

## Current Architecture (Day 8 Milestone)

- **Frontend:** React + Vite (Port `3000`) with React Router, protected role routes, AuthContext (`localStorage` session persistence), separate dashboards for ADMIN, NGO, and CONTRIBUTOR, and GeoJSON polygon boundary management.
- **Backend:** Node.js + Express (Port `5000`) with JWT authentication, role authorization middleware (`authMiddleware`, `requireRole`), bcrypt password hashing, Multer file upload validation, and real GIS Point-in-Polygon verification via `@turf/boolean-point-in-polygon` and `@turf/helpers`.
- **Database:** MongoDB via Mongoose (tested on `mongodb://127.0.0.1:27017/mrv_carbon_demo`)
- **Geospatial Engine (Day 8):**
  - Project GeoJSON `boundary` with version tracking (`boundaryVersion`).
  - Strict GeoJSON Polygon validation (linear rings, $\ge 4$ coordinate pairs, closed rings, coordinate bounds).
  - Submissions evaluated at creation: `inside` or `outside` (or `not_checked` for unbounded projects) with boundary version recording (`locationBoundaryVersion`).
- **Authentication & Roles:**
  - `ADMIN`: Project creation (with GeoJSON boundary), editing, publishing, closing, demo management.
  - `NGO`: Submission review queue (with location badges), approve, reject (requires reason), field review.
  - `CONTRIBUTOR`: View published projects, submit activity evidence records with required coordinates.
- **File Storage:** Local evidence uploads managed via Multer (`backend/uploads/`), served at `/uploads/*`
- **Synthetic Assets:** Standalone local synthetic evidence images (`frontend/public/demo-assets/` and `backend/sample_assets/`)
- **API & Upload Proxies:** Vite dev proxy forwards both `/api/*` and `/uploads/*` to `http://localhost:5000`
- **Demo Accounts:** Admin (`admin@demo.local`), NGO (`ngo@demo.local`), Contributor (`contributor@demo.local`), initialized via `npm run seed`.
- **Test Automation:** Comprehensive end-to-end API suites covering Day 6 regression, Day 7A auth/authorization, Day 7B complete endpoint matrix hardening, and Day 8 GIS location verification (all 4 run under `npm test`).

---

## Prerequisites

- [Node.js](https://nodejs.org/) (v18+ or v20+ recommended, tested on v22.17.0)
- npm (tested on 11.8.0)
- **MongoDB**: Local MongoDB Windows service on port 27017 or MongoDB Atlas connection string.

---

## Environment Configuration

### Backend (`backend/.env`)
```env
PORT=5000
# Local MongoDB connection (default):
MONGO_URI=mongodb://127.0.0.1:27017/mrv_carbon_demo
```
> **Note:** `.env` and `backend/uploads/` are ignored by Git in `.gitignore` to prevent secret and media leakage.

---

## Installation & Setup

### 1. Install Dependencies
```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

---

## Running the Project

Open two separate terminal windows:

### Terminal 1: Start Backend
```bash
cd backend
npm run dev
```
*Backend server runs at:* `http://localhost:5000`  
*Health endpoint:* `http://localhost:5000/api/health`

### Terminal 2: Start Frontend
```bash
cd frontend
npm run dev
```
*Frontend app runs at:* `http://localhost:3000`

---

## Available API Endpoints

| Method | Endpoint | Required Role | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Returns service and database status. |
| `POST` | `/api/auth/register` | Public | Registers a new user (strictly restricted to `CONTRIBUTOR` role). |
| `POST` | `/api/auth/login` | Public | Authenticates credentials, returns signed JWT and user profile. |
| `GET` | `/api/auth/me` | Authenticated | Returns current authenticated user identity and role. |
| `GET` | `/api/projects` | Authenticated | Returns projects (supports `?status=...` query filter). |
| `GET` | `/api/projects/:id` | Authenticated | Returns single project details by ID. |
| `POST` | `/api/projects` | `ADMIN` | Creates an environmental project. |
| `PATCH` | `/api/projects/:id` | `ADMIN` | Updates project configuration fields. |
| `PATCH` | `/api/projects/:id/publish` | `ADMIN` | Publishes a draft project. |
| `PATCH` | `/api/projects/:id/close` | `ADMIN` | Closes a project. |
| `POST` | `/api/projects/:projectId/submissions` | `CONTRIBUTOR` | Submits activity evidence with images (JPEG, PNG, WebP up to 5 MB each, max 5 images). |
| `GET` | `/api/projects/:projectId/submissions` | Authenticated | Lists submissions for a specific project. |
| `GET` | `/api/submissions` | `NGO`, `ADMIN` | Lists all submissions across projects (supports `?reviewStatus=...` filter). |
| `PATCH` | `/api/submissions/:id/review` | `NGO` | Updates submission review status (`approved`, `rejected`, `field_review`). |
| `DELETE` | `/api/submissions/demo` | `ADMIN` | Safely purges only demo submissions (`isDemo: true`), preserving real submissions. |
| `GET` | `/uploads/:filename` | Public | Serves uploaded evidence images. |

---

## Testing & Verification

Run all test suites from the `backend/` directory:

```bash
# Run complete test suite (Auth, Day 7B Endpoints, Day 6 Regression, Day 8 GIS Location)
npm test

# Run individual test suites
npm run test:auth      # Day 7A authentication & authorization matrix
npm run test:day7b     # Day 7B 67-point exhaustive endpoint hardening
npm run test:day6      # Day 6 scenario & upload regression tests
npm run test:day8      # Day 8 GIS point-in-polygon verification suite (12 tests)
```

Build the frontend:
```bash
cd frontend && npm run build
```

---

## Demo Scenarios Panel (Day 6)

The application features a dedicated **⚡ Demo Scenarios (Day 6)** tab with five predictable, pre-configured test actions to showcase the platform's verification workflows without manual form data entry:

1. **Valid Evidence Submission:**
   - Submits a realistic field report (`120 native saplings planted with drip irrigation`) with 1 valid synthetic photo (`valid-sapling-proof.png`).
   - Stored in MongoDB with initial status `pending`, `aiStatus: not_started`, and `locationCheckStatus: not_checked`.
2. **Multiple Evidence Photos:**
   - Submits a 3-stage agroforestry report attaching 3 distinct synthetic photos (`pit excavation`, `organic compost mulch`, `sapling tagging`).
   - Verifies multi-file Multer upload and confirms compliance with the &le; 5 photos and 5 MB file size limit.
3. **Outside-Boundary Scenario (Simulated):**
   - Transmits coordinates situated outside the reserve boundary envelope (e.g. Bangalore Urban coords for a Wayanad project).
   - Explicitly marked as a *simulation*: real backend `locationCheckStatus` honestly remains `not_checked` until a future GIS polygon engine is integrated.
4. **Unclear Evidence / Field Review:**
   - Submits evidence obscured by severe ground fog / glare.
   - Preserves honest prototype claims (`aiStatus: not_started`, no fabricated AI predictions).
   - Demonstrates the reviewer workflow, with a direct one-click action to transition the submission to `field_review` using the real review API.
5. **Invalid Evidence (Backend Validation Test):**
   - Transmits an unsupported document format (`invalid-sample-document.txt`) directly to the upload endpoint.
   - Intercepted by real Express & Multer validation middleware, returning **HTTP 400 Bad Request** (`Unsupported file type... Only JPEG, PNG, and WebP images are allowed.`) with zero invalid files or records stored.

### Safety & Integrity Constraints
- **Duplicate Prevention:** While an action is running, buttons display loading state and prevent duplicate clicks. Repeated clicks for an existing scenario detect the existing record and alert the user rather than creating duplicate records in MongoDB.
- **Safe Demo Cleanup:** A dedicated `Clear Demo Submissions Only` action deletes only test submissions marked with `isDemo: true`, requiring explicit confirmation and never deleting ordinary contributor submissions.
- **Automated Test Suite:** Run `node backend/test-day6.js` to execute automated end-to-end assertions against the running backend API.
