import assert from 'assert';
import fs from 'fs';
import path from 'path';

const API_BASE = 'http://localhost:5000/api';
const UPLOADS_BASE = 'http://localhost:5000/uploads';

let passedCount = 0;
let failedCount = 0;

function pass(testName) {
  passedCount++;
  console.log(`[PASS] ${testName}`);
}

function fail(testName, err) {
  failedCount++;
  console.error(`[FAIL] ${testName}: ${err.message}`);
}

async function login(email, password) {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  if (!res.ok) {
    throw new Error(`Login failed for ${email}: HTTP ${res.status}`);
  }
  const data = await res.json();
  return { token: data.token, user: data.user };
}

async function runAllTests() {
  console.log('========================================');
  console.log('DAY 7B API ENDPOINT TESTS');
  console.log('========================================\n');

  // --- PART 1: AUTHENTICATION TESTING ---
  console.log('--- PART 1 & 2: AUTHENTICATION & LOGIN ---');

  // 1. Valid Registration (Creates CONTRIBUTOR)
  const uniqueEmail = `test_contrib_${Date.now()}@demo.local`;
  try {
    const regRes = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Auto Tester Contributor',
        email: uniqueEmail,
        password: 'password123'
      })
    });
    assert.strictEqual(regRes.status, 201);
    const regData = await regRes.json();
    assert.strictEqual(regData.user.role, 'CONTRIBUTOR');
    assert.strictEqual(regData.user.email, uniqueEmail);
    assert.strictEqual(regData.user.passwordHash, undefined);
    assert.ok(regData.token);
    pass('POST /api/auth/register - valid contributor registration');
  } catch (err) {
    fail('POST /api/auth/register - valid contributor registration', err);
  }

  // 2. Duplicate Email Registration -> 409
  try {
    const dupRes = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Duplicate User',
        email: uniqueEmail,
        password: 'password123'
      })
    });
    assert.strictEqual(dupRes.status, 409);
    pass('POST /api/auth/register - duplicate email rejected (409)');
  } catch (err) {
    fail('POST /api/auth/register - duplicate email rejected', err);
  }

  // 3. Registration: Missing Name -> 400
  try {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: `noname_${Date.now()}@demo.local`, password: 'password123' })
    });
    assert.strictEqual(res.status, 400);
    pass('POST /api/auth/register - missing name rejected (400)');
  } catch (err) {
    fail('POST /api/auth/register - missing name rejected', err);
  }

  // 4. Registration: Missing Email -> 400
  try {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'No Email', password: 'password123' })
    });
    assert.strictEqual(res.status, 400);
    pass('POST /api/auth/register - missing email rejected (400)');
  } catch (err) {
    fail('POST /api/auth/register - missing email rejected', err);
  }

  // 5. Registration: Missing/Short Password -> 400
  try {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Short Pass', email: `shortpass_${Date.now()}@demo.local`, password: '123' })
    });
    assert.strictEqual(res.status, 400);
    pass('POST /api/auth/register - short password rejected (400)');
  } catch (err) {
    fail('POST /api/auth/register - short password rejected', err);
  }

  // 6. Registration: Invalid Email Format -> 400
  try {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Bad Email', email: 'not-an-email', password: 'password123' })
    });
    assert.strictEqual(res.status, 400);
    pass('POST /api/auth/register - invalid email format rejected (400)');
  } catch (err) {
    fail('POST /api/auth/register - invalid email format rejected', err);
  }

  // 7. Registration: Attempt to Register as ADMIN -> Forced to CONTRIBUTOR
  try {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Hacker Admin',
        email: `fakeadmin_${Date.now()}@demo.local`,
        password: 'password123',
        role: 'ADMIN'
      })
    });
    assert.strictEqual(res.status, 201);
    const data = await res.json();
    assert.strictEqual(data.user.role, 'CONTRIBUTOR');
    pass('POST /api/auth/register - ADMIN role escalation blocked (assigned CONTRIBUTOR)');
  } catch (err) {
    fail('POST /api/auth/register - ADMIN escalation blocked', err);
  }

  // 8. Registration: Attempt to Register as NGO -> Forced to CONTRIBUTOR
  try {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Hacker NGO',
        email: `fakengo_${Date.now()}@demo.local`,
        password: 'password123',
        role: 'NGO'
      })
    });
    assert.strictEqual(res.status, 201);
    const data = await res.json();
    assert.strictEqual(data.user.role, 'CONTRIBUTOR');
    pass('POST /api/auth/register - NGO role escalation blocked (assigned CONTRIBUTOR)');
  } catch (err) {
    fail('POST /api/auth/register - NGO escalation blocked', err);
  }

  // --- PART 2: LOGIN ENDPOINT ---
  let adminAuth, ngoAuth, contribAuth;

  // 9. Valid ADMIN Login
  try {
    adminAuth = await login('admin@demo.local', 'admin123');
    assert.strictEqual(adminAuth.user.role, 'ADMIN');
    assert.strictEqual(adminAuth.user.passwordHash, undefined);
    assert.ok(adminAuth.user.id);
    assert.ok(adminAuth.token);
    pass('POST /api/auth/login - ADMIN login (200, JWT returned, passwordHash excluded)');
  } catch (err) {
    fail('POST /api/auth/login - ADMIN', err);
  }

  // 10. Valid NGO Login
  try {
    ngoAuth = await login('ngo@demo.local', 'ngo123');
    assert.strictEqual(ngoAuth.user.role, 'NGO');
    assert.strictEqual(ngoAuth.user.passwordHash, undefined);
    assert.ok(ngoAuth.token);
    pass('POST /api/auth/login - NGO login (200, JWT returned, passwordHash excluded)');
  } catch (err) {
    fail('POST /api/auth/login - NGO', err);
  }

  // 11. Valid CONTRIBUTOR Login
  try {
    contribAuth = await login('contributor@demo.local', 'contributor123');
    assert.strictEqual(contribAuth.user.role, 'CONTRIBUTOR');
    assert.strictEqual(contribAuth.user.passwordHash, undefined);
    assert.ok(contribAuth.token);
    pass('POST /api/auth/login - CONTRIBUTOR login (200, JWT returned, passwordHash excluded)');
  } catch (err) {
    fail('POST /api/auth/login - CONTRIBUTOR', err);
  }

  // 12. Login: Wrong Password -> 401
  try {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@demo.local', password: 'incorrect_password' })
    });
    assert.strictEqual(res.status, 401);
    pass('POST /api/auth/login - wrong password rejected (401)');
  } catch (err) {
    fail('POST /api/auth/login - wrong password rejected', err);
  }

  // 13. Login: Unknown Email -> 401
  try {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'ghost_user@demo.local', password: 'any_password' })
    });
    assert.strictEqual(res.status, 401);
    pass('POST /api/auth/login - unknown email rejected (401)');
  } catch (err) {
    fail('POST /api/auth/login - unknown email rejected', err);
  }

  // 14. Login: Missing Email/Password -> 400
  try {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@demo.local' })
    });
    assert.strictEqual(res.status, 400);
    pass('POST /api/auth/login - missing password rejected (400)');
  } catch (err) {
    fail('POST /api/auth/login - missing password rejected', err);
  }

  // --- PART 3: CURRENT USER ENDPOINT (/api/auth/me) ---
  console.log('\n--- PART 3: GET /api/auth/me ---');

  // 15. GET /auth/me - ADMIN Token
  try {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: { 'Authorization': `Bearer ${adminAuth.token}` }
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.user.role, 'ADMIN');
    assert.strictEqual(data.user.email, 'admin@demo.local');
    pass('GET /api/auth/me - ADMIN token returns valid identity');
  } catch (err) {
    fail('GET /api/auth/me - ADMIN', err);
  }

  // 16. GET /auth/me - NGO Token
  try {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: { 'Authorization': `Bearer ${ngoAuth.token}` }
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.user.role, 'NGO');
    pass('GET /api/auth/me - NGO token returns valid identity');
  } catch (err) {
    fail('GET /api/auth/me - NGO', err);
  }

  // 17. GET /auth/me - CONTRIBUTOR Token
  try {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: { 'Authorization': `Bearer ${contribAuth.token}` }
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.user.role, 'CONTRIBUTOR');
    pass('GET /api/auth/me - CONTRIBUTOR token returns valid identity');
  } catch (err) {
    fail('GET /api/auth/me - CONTRIBUTOR', err);
  }

  // 18. GET /auth/me - Missing Token -> 401
  try {
    const res = await fetch(`${API_BASE}/auth/me`);
    assert.strictEqual(res.status, 401);
    pass('GET /api/auth/me - missing token rejected (401)');
  } catch (err) {
    fail('GET /api/auth/me - missing token', err);
  }

  // 19. GET /auth/me - Invalid Token -> 401
  try {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: { 'Authorization': 'Bearer fake.invalid.jwt.token' }
    });
    assert.strictEqual(res.status, 401);
    pass('GET /api/auth/me - invalid token rejected (401)');
  } catch (err) {
    fail('GET /api/auth/me - invalid token', err);
  }

  // 20. GET /auth/me - Malformed Bearer Header -> 401
  try {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: { 'Authorization': 'NotBearerToken' }
    });
    assert.strictEqual(res.status, 401);
    pass('GET /api/auth/me - malformed authorization header rejected (401)');
  } catch (err) {
    fail('GET /api/auth/me - malformed header', err);
  }

  // --- PART 5: PROJECT ENDPOINTS ---
  console.log('\n--- PART 5: PROJECT ENDPOINTS ---');

  let testProjectId;

  // 21. POST /api/projects - ADMIN (201 Created)
  try {
    const res = await fetch(`${API_BASE}/projects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminAuth.token}`
      },
      body: JSON.stringify({
        name: 'Nilgiri Canopy Restoration Project',
        description: 'Comprehensive reforestation and mangrove corridor testing.',
        location: 'Nilgiris, Tamil Nadu, India',
        latitude: 11.4102,
        longitude: 76.6950,
        status: 'draft',
        eligibilityRules: ['Land tenure agreement verified', 'Native saplings only'],
        requiredEvidence: ['Geotagged planting photo', 'Pit excavation receipt']
      })
    });
    assert.strictEqual(res.status, 201);
    const data = await res.json();
    testProjectId = data._id;
    assert.strictEqual(data.status, 'draft');
    assert.strictEqual(data.name, 'Nilgiri Canopy Restoration Project');
    pass('POST /api/projects - ADMIN successfully created project (201)');
  } catch (err) {
    fail('POST /api/projects - ADMIN', err);
  }

  // 22. POST /api/projects - NGO Blocked -> 403
  try {
    const res = await fetch(`${API_BASE}/projects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${ngoAuth.token}`
      },
      body: JSON.stringify({ name: 'Unauthorized NGO Project', location: 'Kerala' })
    });
    assert.strictEqual(res.status, 403);
    pass('POST /api/projects - NGO blocked (403)');
  } catch (err) {
    fail('POST /api/projects - NGO blocked', err);
  }

  // 23. POST /api/projects - CONTRIBUTOR Blocked -> 403
  try {
    const res = await fetch(`${API_BASE}/projects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${contribAuth.token}`
      },
      body: JSON.stringify({ name: 'Unauthorized Contrib Project', location: 'Kerala' })
    });
    assert.strictEqual(res.status, 403);
    pass('POST /api/projects - CONTRIBUTOR blocked (403)');
  } catch (err) {
    fail('POST /api/projects - CONTRIBUTOR blocked', err);
  }

  // 24. POST /api/projects - No Token -> 401
  try {
    const res = await fetch(`${API_BASE}/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'No Token Project', location: 'Kerala' })
    });
    assert.strictEqual(res.status, 401);
    pass('POST /api/projects - no token rejected (401)');
  } catch (err) {
    fail('POST /api/projects - no token rejected', err);
  }

  // 25. POST /api/projects - Validation: Missing Name -> 400
  try {
    const res = await fetch(`${API_BASE}/projects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminAuth.token}`
      },
      body: JSON.stringify({ location: 'Kerala' })
    });
    assert.strictEqual(res.status, 400);
    pass('POST /api/projects - missing name rejected (400)');
  } catch (err) {
    fail('POST /api/projects - missing name rejected', err);
  }

  // 26. POST /api/projects - Validation: Invalid Latitude/Longitude -> 400
  try {
    const res = await fetch(`${API_BASE}/projects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminAuth.token}`
      },
      body: JSON.stringify({ name: 'Invalid Coords Project', location: 'Kerala', latitude: 999 })
    });
    assert.strictEqual(res.status, 400);
    pass('POST /api/projects - out-of-range latitude (>90) rejected (400)');
  } catch (err) {
    fail('POST /api/projects - invalid latitude rejected', err);
  }

  // 27. GET /api/projects - All Authenticated Roles (200)
  for (const [roleName, authObj] of [['ADMIN', adminAuth], ['NGO', ngoAuth], ['CONTRIBUTOR', contribAuth]]) {
    try {
      const res = await fetch(`${API_BASE}/projects`, {
        headers: { 'Authorization': `Bearer ${authObj.token}` }
      });
      assert.strictEqual(res.status, 200);
      const list = await res.json();
      assert.ok(Array.isArray(list));
      pass(`GET /api/projects - ${roleName} can list projects (200)`);
    } catch (err) {
      fail(`GET /api/projects - ${roleName}`, err);
    }
  }

  // 28. GET /api/projects - Unauthenticated -> 401
  try {
    const res = await fetch(`${API_BASE}/projects`);
    assert.strictEqual(res.status, 401);
    pass('GET /api/projects - unauthenticated request rejected (401)');
  } catch (err) {
    fail('GET /api/projects - unauthenticated', err);
  }

  // 29. GET /api/projects?status=draft and ?status=published Filtering
  try {
    const draftRes = await fetch(`${API_BASE}/projects?status=draft`, {
      headers: { 'Authorization': `Bearer ${adminAuth.token}` }
    });
    assert.strictEqual(draftRes.status, 200);
    const drafts = await draftRes.json();
    assert.ok(drafts.every((p) => p.status === 'draft'));

    const pubRes = await fetch(`${API_BASE}/projects?status=published`, {
      headers: { 'Authorization': `Bearer ${adminAuth.token}` }
    });
    assert.strictEqual(pubRes.status, 200);
    const pubs = await pubRes.json();
    assert.ok(pubs.every((p) => p.status === 'published'));

    pass('GET /api/projects?status=... - status filter works accurately');
  } catch (err) {
    fail('GET /api/projects?status=...', err);
  }

  // 30. GET /api/projects/:id - Existing Project -> 200
  try {
    const res = await fetch(`${API_BASE}/projects/${testProjectId}`, {
      headers: { 'Authorization': `Bearer ${adminAuth.token}` }
    });
    assert.strictEqual(res.status, 200);
    const proj = await res.json();
    assert.strictEqual(proj._id, testProjectId);
    pass('GET /api/projects/:id - existing project retrieved (200)');
  } catch (err) {
    fail('GET /api/projects/:id - existing', err);
  }

  // 31. GET /api/projects/:id - Nonexistent Project -> 404
  try {
    const fakeId = '507f1f77bcf86cd799439011';
    const res = await fetch(`${API_BASE}/projects/${fakeId}`, {
      headers: { 'Authorization': `Bearer ${adminAuth.token}` }
    });
    assert.strictEqual(res.status, 404);
    pass('GET /api/projects/:id - nonexistent project returns 404');
  } catch (err) {
    fail('GET /api/projects/:id - nonexistent', err);
  }

  // 32. GET /api/projects/:id - Malformed ID -> 400
  try {
    const res = await fetch(`${API_BASE}/projects/not-a-valid-mongo-id`, {
      headers: { 'Authorization': `Bearer ${adminAuth.token}` }
    });
    assert.strictEqual(res.status, 400);
    pass('GET /api/projects/:id - malformed ID returns 400');
  } catch (err) {
    fail('GET /api/projects/:id - malformed ID', err);
  }

  // 33. PATCH /api/projects/:id - Update Project (ADMIN)
  try {
    const res = await fetch(`${API_BASE}/projects/${testProjectId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminAuth.token}`
      },
      body: JSON.stringify({
        description: 'Updated Nilgiri project configuration'
      })
    });
    assert.strictEqual(res.status, 200);
    const updated = await res.json();
    assert.strictEqual(updated.description, 'Updated Nilgiri project configuration');
    pass('PATCH /api/projects/:id - ADMIN successfully updated project config');
  } catch (err) {
    fail('PATCH /api/projects/:id - ADMIN update', err);
  }

  // 34. PATCH /api/projects/:id - Invalid Values Rejected (400)
  try {
    const res = await fetch(`${API_BASE}/projects/${testProjectId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminAuth.token}`
      },
      body: JSON.stringify({ latitude: 999 })
    });
    assert.strictEqual(res.status, 400);
    pass('PATCH /api/projects/:id - invalid latitude (>90) rejected (400)');
  } catch (err) {
    fail('PATCH /api/projects/:id - invalid values', err);
  }

  // 35. PATCH /api/projects/:id/publish - ADMIN -> 200
  try {
    const res = await fetch(`${API_BASE}/projects/${testProjectId}/publish`, {
      method: 'PATCH',
      headers: { 'Authorization': `Bearer ${adminAuth.token}` }
    });
    assert.strictEqual(res.status, 200);
    const pubData = await res.json();
    assert.strictEqual(pubData.status, 'published');
    pass('PATCH /api/projects/:id/publish - ADMIN published project (status = published)');
  } catch (err) {
    fail('PATCH /api/projects/:id/publish - ADMIN', err);
  }

  // 36. PATCH /api/projects/:id/publish - NGO Blocked -> 403
  try {
    const res = await fetch(`${API_BASE}/projects/${testProjectId}/publish`, {
      method: 'PATCH',
      headers: { 'Authorization': `Bearer ${ngoAuth.token}` }
    });
    assert.strictEqual(res.status, 403);
    pass('PATCH /api/projects/:id/publish - NGO blocked (403)');
  } catch (err) {
    fail('PATCH /api/projects/:id/publish - NGO blocked', err);
  }

  // 37. PATCH /api/projects/:id/close - ADMIN -> 200
  // First create a temporary project to test close
  let tempProjectId;
  try {
    const createRes = await fetch(`${API_BASE}/projects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminAuth.token}`
      },
      body: JSON.stringify({ name: 'Temp Close Test', location: 'Wayanad', status: 'published' })
    });
    const created = await createRes.json();
    tempProjectId = created._id;

    const closeRes = await fetch(`${API_BASE}/projects/${tempProjectId}/close`, {
      method: 'PATCH',
      headers: { 'Authorization': `Bearer ${adminAuth.token}` }
    });
    assert.strictEqual(closeRes.status, 200);
    const closed = await closeRes.json();
    assert.strictEqual(closed.status, 'closed');
    pass('PATCH /api/projects/:id/close - ADMIN closed project (status = closed)');
  } catch (err) {
    fail('PATCH /api/projects/:id/close - ADMIN', err);
  }

  // 38. PATCH /api/projects/:id/close - CONTRIBUTOR Blocked -> 403
  try {
    const res = await fetch(`${API_BASE}/projects/${tempProjectId}/close`, {
      method: 'PATCH',
      headers: { 'Authorization': `Bearer ${contribAuth.token}` }
    });
    assert.strictEqual(res.status, 403);
    pass('PATCH /api/projects/:id/close - CONTRIBUTOR blocked (403)');
  } catch (err) {
    fail('PATCH /api/projects/:id/close - CONTRIBUTOR blocked', err);
  }

  // --- PART 6 & 7: SUBMISSION ENDPOINTS ---
  console.log('\n--- PART 6 & 7: SUBMISSION ENDPOINTS ---');

  let testSubmissionId;
  const sampleImagePath = path.resolve('./sample_assets/valid-sapling-proof.png');
  const sampleImageBuf = fs.readFileSync(sampleImagePath);

  // 39. POST /api/projects/:id/submissions - CONTRIBUTOR (201 Created)
  try {
    const formData = new FormData();
    formData.append('activityDescription', 'Planted 150 native bamboo saplings on contour boundary line.');
    formData.append('capturedLatitude', '11.4102');
    formData.append('capturedLongitude', '76.6950');
    formData.append('images', new Blob([sampleImageBuf], { type: 'image/png' }), 'valid-sapling-proof.png');

    const res = await fetch(`${API_BASE}/projects/${testProjectId}/submissions`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${contribAuth.token}` },
      body: formData
    });
    assert.strictEqual(res.status, 201);
    const sub = await res.json();
    testSubmissionId = sub._id;
    assert.strictEqual(sub.reviewStatus, 'pending');
    assert.strictEqual(sub.aiStatus, 'not_started');
    assert.strictEqual(sub.evidenceFiles.length, 1);
    assert.strictEqual(sub.projectId, testProjectId);
    pass('POST /api/projects/:projectId/submissions - CONTRIBUTOR submitted evidence (201)');
  } catch (err) {
    fail('POST /api/projects/:projectId/submissions - CONTRIBUTOR', err);
  }

  // 40. POST submissions - ADMIN Blocked -> 403
  try {
    const formData = new FormData();
    formData.append('activityDescription', 'Admin trying to submit evidence');
    const res = await fetch(`${API_BASE}/projects/${testProjectId}/submissions`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${adminAuth.token}` },
      body: formData
    });
    assert.strictEqual(res.status, 403);
    pass('POST /api/projects/:projectId/submissions - ADMIN blocked (403)');
  } catch (err) {
    fail('POST /api/projects/:projectId/submissions - ADMIN blocked', err);
  }

  // 41. POST submissions - NGO Blocked -> 403
  try {
    const formData = new FormData();
    formData.append('activityDescription', 'NGO trying to submit evidence');
    const res = await fetch(`${API_BASE}/projects/${testProjectId}/submissions`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${ngoAuth.token}` },
      body: formData
    });
    assert.strictEqual(res.status, 403);
    pass('POST /api/projects/:projectId/submissions - NGO blocked (403)');
  } catch (err) {
    fail('POST /api/projects/:projectId/submissions - NGO blocked', err);
  }

  // 42. POST submissions - Unauthenticated -> 401
  try {
    const formData = new FormData();
    formData.append('activityDescription', 'Anonymous evidence');
    const res = await fetch(`${API_BASE}/projects/${testProjectId}/submissions`, {
      method: 'POST',
      body: formData
    });
    assert.strictEqual(res.status, 401);
    pass('POST /api/projects/:projectId/submissions - no token rejected (401)');
  } catch (err) {
    fail('POST /api/projects/:projectId/submissions - no token', err);
  }

  // 43. POST submissions - Closed Project -> 400
  try {
    const formData = new FormData();
    formData.append('activityDescription', 'Submitting to a closed project');
    const res = await fetch(`${API_BASE}/projects/${tempProjectId}/submissions`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${contribAuth.token}` },
      body: formData
    });
    assert.strictEqual(res.status, 400);
    pass('POST /api/projects/:projectId/submissions - closed project rejected (400)');
  } catch (err) {
    fail('POST /api/projects/:projectId/submissions - closed project', err);
  }

  // 44. POST submissions - Short Activity Description (<5 chars) -> 400
  try {
    const formData = new FormData();
    formData.append('activityDescription', 'bad');
    const res = await fetch(`${API_BASE}/projects/${testProjectId}/submissions`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${contribAuth.token}` },
      body: formData
    });
    assert.strictEqual(res.status, 400);
    pass('POST /api/projects/:projectId/submissions - description <5 chars rejected (400)');
  } catch (err) {
    fail('POST /api/projects/:projectId/submissions - short description', err);
  }

  // 45. POST submissions - Unsupported File Type (.txt) -> 400
  try {
    const formData = new FormData();
    formData.append('activityDescription', 'Testing unsupported file upload.');
    formData.append('images', new Blob(['Unsupported text file'], { type: 'text/plain' }), 'unsupported.txt');

    const res = await fetch(`${API_BASE}/projects/${testProjectId}/submissions`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${contribAuth.token}` },
      body: formData
    });
    assert.strictEqual(res.status, 400);
    pass('POST /api/projects/:projectId/submissions - unsupported .txt rejected (400)');
  } catch (err) {
    fail('POST /api/projects/:projectId/submissions - unsupported file', err);
  }

  // 46. POST submissions - Maximum File Limit (>5 images) -> 400
  try {
    const formData = new FormData();
    formData.append('activityDescription', 'Testing uploading 6 images.');
    for (let i = 1; i <= 6; i++) {
      formData.append('images', new Blob([sampleImageBuf], { type: 'image/png' }), `img_${i}.png`);
    }

    const res = await fetch(`${API_BASE}/projects/${testProjectId}/submissions`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${contribAuth.token}` },
      body: formData
    });
    assert.strictEqual(res.status, 400);
    pass('POST /api/projects/:projectId/submissions - >5 images rejected (400)');
  } catch (err) {
    fail('POST /api/projects/:projectId/submissions - >5 images', err);
  }

  // 47. GET /api/projects/:projectId/submissions - Project Submissions List
  try {
    const res = await fetch(`${API_BASE}/projects/${testProjectId}/submissions`, {
      headers: { 'Authorization': `Bearer ${contribAuth.token}` }
    });
    assert.strictEqual(res.status, 200);
    const subs = await res.json();
    assert.ok(Array.isArray(subs));
    assert.ok(subs.some((s) => s._id === testSubmissionId));
    pass('GET /api/projects/:projectId/submissions - project submissions retrieved (200)');
  } catch (err) {
    fail('GET /api/projects/:projectId/submissions', err);
  }

  // --- PART 8: GLOBAL SUBMISSION ENDPOINT ---
  console.log('\n--- PART 8: GET /api/submissions ---');

  // 48. GET /api/submissions - NGO Allowed (200)
  try {
    const res = await fetch(`${API_BASE}/submissions`, {
      headers: { 'Authorization': `Bearer ${ngoAuth.token}` }
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.ok(Array.isArray(data));
    pass('GET /api/submissions - NGO allowed (200)');
  } catch (err) {
    fail('GET /api/submissions - NGO', err);
  }

  // 49. GET /api/submissions - ADMIN Allowed (200)
  try {
    const res = await fetch(`${API_BASE}/submissions`, {
      headers: { 'Authorization': `Bearer ${adminAuth.token}` }
    });
    assert.strictEqual(res.status, 200);
    pass('GET /api/submissions - ADMIN allowed (200)');
  } catch (err) {
    fail('GET /api/submissions - ADMIN', err);
  }

  // 50. GET /api/submissions - CONTRIBUTOR Blocked (403)
  try {
    const res = await fetch(`${API_BASE}/submissions`, {
      headers: { 'Authorization': `Bearer ${contribAuth.token}` }
    });
    assert.strictEqual(res.status, 403);
    pass('GET /api/submissions - CONTRIBUTOR blocked (403)');
  } catch (err) {
    fail('GET /api/submissions - CONTRIBUTOR blocked', err);
  }

  // 51. GET /api/submissions - Status Filter (?reviewStatus=pending)
  try {
    const res = await fetch(`${API_BASE}/submissions?reviewStatus=pending`, {
      headers: { 'Authorization': `Bearer ${ngoAuth.token}` }
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.ok(data.every((s) => s.reviewStatus === 'pending'));
    pass('GET /api/submissions?reviewStatus=pending - filter works correctly');
  } catch (err) {
    fail('GET /api/submissions?reviewStatus=pending', err);
  }

  // --- PART 9 & 10: NGO REVIEW ENDPOINT & STATE MACHINE ---
  console.log('\n--- PART 9 & 10: REVIEW ENDPOINT & STATE MACHINE ---');

  // 52. Rejection without Reason -> 400
  try {
    const res = await fetch(`${API_BASE}/submissions/${testSubmissionId}/review`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${ngoAuth.token}`
      },
      body: JSON.stringify({ reviewStatus: 'rejected' })
    });
    assert.strictEqual(res.status, 400);
    pass('PATCH /api/submissions/:id/review - rejection without reason rejected (400)');
  } catch (err) {
    fail('PATCH /api/submissions/:id/review - rejection without reason', err);
  }

  // 53. Transition: pending -> field_review
  try {
    const res = await fetch(`${API_BASE}/submissions/${testSubmissionId}/review`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${ngoAuth.token}`
      },
      body: JSON.stringify({
        reviewStatus: 'field_review',
        reviewNote: 'In-person inspection required to verify species composition.'
      })
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.reviewStatus, 'field_review');
    assert.strictEqual(data.reviewNote, 'In-person inspection required to verify species composition.');
    assert.ok(data.reviewedAt);
    pass('PATCH /api/submissions/:id/review - pending -> field_review (200, note and timestamp recorded)');
  } catch (err) {
    fail('PATCH /api/submissions/:id/review - pending -> field_review', err);
  }

  // 54. Transition: field_review -> approved
  try {
    const res = await fetch(`${API_BASE}/submissions/${testSubmissionId}/review`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${ngoAuth.token}`
      },
      body: JSON.stringify({
        reviewStatus: 'approved',
        reviewNote: 'Ground audit completed. Tree count verified.'
      })
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.reviewStatus, 'approved');
    pass('PATCH /api/submissions/:id/review - field_review -> approved (200, state finalized)');
  } catch (err) {
    fail('PATCH /api/submissions/:id/review - field_review -> approved', err);
  }

  // 55. Review: CONTRIBUTOR Blocked -> 403
  try {
    const res = await fetch(`${API_BASE}/submissions/${testSubmissionId}/review`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${contribAuth.token}`
      },
      body: JSON.stringify({ reviewStatus: 'approved' })
    });
    assert.strictEqual(res.status, 403);
    pass('PATCH /api/submissions/:id/review - CONTRIBUTOR blocked (403)');
  } catch (err) {
    fail('PATCH /api/submissions/:id/review - CONTRIBUTOR blocked', err);
  }

  // 56. Review: Invalid reviewStatus -> 400
  try {
    const res = await fetch(`${API_BASE}/submissions/${testSubmissionId}/review`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${ngoAuth.token}`
      },
      body: JSON.stringify({ reviewStatus: 'super_approved' })
    });
    assert.strictEqual(res.status, 400);
    pass('PATCH /api/submissions/:id/review - invalid status rejected (400)');
  } catch (err) {
    fail('PATCH /api/submissions/:id/review - invalid status', err);
  }

  // 57. Review: Nonexistent Submission -> 404
  try {
    const fakeSubId = '507f1f77bcf86cd799439011';
    const res = await fetch(`${API_BASE}/submissions/${fakeSubId}/review`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${ngoAuth.token}`
      },
      body: JSON.stringify({ reviewStatus: 'approved' })
    });
    assert.strictEqual(res.status, 404);
    pass('PATCH /api/submissions/:id/review - nonexistent submission returns 404');
  } catch (err) {
    fail('PATCH /api/submissions/:id/review - nonexistent', err);
  }

  // --- PART 11 & 12: EVIDENCE FILE ENDPOINT & VALIDATION ---
  console.log('\n--- PART 11 & 12: EVIDENCE FILE ENDPOINT ---');

  // 58. Evidence File Serving
  try {
    const subRes = await fetch(`${API_BASE}/projects/${testProjectId}/submissions`, {
      headers: { 'Authorization': `Bearer ${contribAuth.token}` }
    });
    const subs = await subRes.json();
    const uploadedFile = subs[0]?.evidenceFiles[0];
    assert.ok(uploadedFile, 'Must have at least 1 uploaded evidence file');

    const fileRes = await fetch(`http://localhost:5000${uploadedFile.url}`);
    assert.strictEqual(fileRes.status, 200);
    assert.ok(fileRes.headers.get('content-type').startsWith('image/'));
    pass(`GET /uploads/:filename - evidence file served with valid MIME type (${fileRes.headers.get('content-type')})`);
  } catch (err) {
    fail('GET /uploads/:filename', err);
  }

  // 59. Evidence File Nonexistent -> 404
  try {
    const fileRes = await fetch(`${UPLOADS_BASE}/nonexistent_evidence_file_12345.png`);
    assert.strictEqual(fileRes.status, 404);
    pass('GET /uploads/:filename - nonexistent file returns 404 without 500 error');
  } catch (err) {
    fail('GET /uploads/:filename - nonexistent', err);
  }

  // --- PART 13 & 14: DEMO SCENARIOS & CLEANUP ---
  console.log('\n--- PART 13 & 14: DEMO SCENARIOS & CLEANUP ---');

  // Count ordinary submissions before demo cleanup
  const allSubsBefore = await fetch(`${API_BASE}/submissions`, {
    headers: { 'Authorization': `Bearer ${ngoAuth.token}` }
  });
  const beforeCount = (await allSubsBefore.json()).length;

  // 60. Demo Cleanup: CONTRIBUTOR Blocked -> 403
  try {
    const res = await fetch(`${API_BASE}/submissions/demo`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${contribAuth.token}` }
    });
    assert.strictEqual(res.status, 403);
    pass('DELETE /api/submissions/demo - CONTRIBUTOR blocked (403)');
  } catch (err) {
    fail('DELETE /api/submissions/demo - CONTRIBUTOR blocked', err);
  }

  // 61. Demo Cleanup: NGO Blocked -> 403
  try {
    const res = await fetch(`${API_BASE}/submissions/demo`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${ngoAuth.token}` }
    });
    assert.strictEqual(res.status, 403);
    pass('DELETE /api/submissions/demo - NGO blocked (403)');
  } catch (err) {
    fail('DELETE /api/submissions/demo - NGO blocked', err);
  }

  // 62. Demo Cleanup: ADMIN Allowed -> 200
  try {
    const res = await fetch(`${API_BASE}/submissions/demo`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${adminAuth.token}` }
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.ok(data.deletedCount !== undefined);
    pass(`DELETE /api/submissions/demo - ADMIN cleaned demo submissions (${data.deletedCount} removed)`);
  } catch (err) {
    fail('DELETE /api/submissions/demo - ADMIN', err);
  }

  // 63. Real Submissions Preserved After Demo Cleanup
  try {
    const allSubsAfter = await fetch(`${API_BASE}/submissions`, {
      headers: { 'Authorization': `Bearer ${ngoAuth.token}` }
    });
    const afterSubs = await allSubsAfter.json();
    // Our testSubmissionId was an ordinary submission (not isDemo: true), so it must be preserved!
    assert.ok(afterSubs.some((s) => s._id === testSubmissionId));
    pass('DELETE /api/submissions/demo - real user submissions strictly preserved');
  } catch (err) {
    fail('DELETE /api/submissions/demo - real submissions preserved', err);
  }

  // --- PART 20: HTTP METHOD TESTING ---
  console.log('\n--- PART 20: HTTP METHOD ROBUSTNESS ---');

  // 64. Unsupported Method on /auth/login (e.g. GET -> 404 or not executed)
  try {
    const res = await fetch(`${API_BASE}/auth/login`, { method: 'GET' });
    assert.strictEqual(res.status, 404);
    pass('GET /api/auth/login - unsupported method rejected safely (404)');
  } catch (err) {
    fail('GET /api/auth/login - unsupported method', err);
  }

  // 65. Unsupported Method on DELETE /projects/:id/publish -> 404
  try {
    const res = await fetch(`${API_BASE}/projects/${testProjectId}/publish`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${adminAuth.token}` }
    });
    assert.strictEqual(res.status, 404);
    pass('DELETE /api/projects/:id/publish - unsupported method rejected safely (404)');
  } catch (err) {
    fail('DELETE /api/projects/:id/publish - unsupported method', err);
  }

  console.log('\n========================================');
  console.log('RESULT');
  console.log('========================================');
  console.log(`Passed: ${passedCount}`);
  console.log(`Failed: ${failedCount}`);
  console.log(`Status: ${failedCount === 0 ? 'PASS' : 'FAIL'}`);
  console.log('========================================\n');

  if (failedCount > 0) {
    process.exit(1);
  }
}

runAllTests().catch((err) => {
  console.error('\nFatal test execution error:', err);
  process.exit(1);
});

