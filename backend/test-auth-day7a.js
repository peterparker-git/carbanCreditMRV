import assert from 'assert';
import fs from 'fs';
import path from 'path';

const API_BASE = 'http://localhost:5000/api';

async function runAuthTests() {
  console.log('=== DAY 7A AUTHENTICATION & AUTHORIZATION TESTS ===\n');

  // --- 1. HEALTH CHECK ---
  console.log('1. Health Check (Public endpoint)');
  const healthRes = await fetch(`${API_BASE}/health`);
  assert.strictEqual(healthRes.status, 200, 'Health check should be public 200');
  console.log('   ✓ Health check accessible without token');

  // --- 2. AUTHENTICATION TESTS ---
  console.log('\n2. Authentication Tests (POST /api/auth/login)');

  // 2a. Valid login - Admin
  const adminLoginRes = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@demo.local', password: 'admin123' })
  });
  const adminData = await adminLoginRes.json();
  if (adminLoginRes.status !== 200) {
    console.error('Admin login returned error:', adminData);
  }
  assert.strictEqual(adminLoginRes.status, 200, 'Admin login should succeed');
  assert.ok(adminData.token, 'Token must be returned');
  assert.strictEqual(adminData.user.role, 'ADMIN', 'Role must be ADMIN');
  assert.strictEqual(adminData.user.email, 'admin@demo.local');
  assert.strictEqual(adminData.user.passwordHash, undefined, 'passwordHash must NEVER be exposed');
  const adminToken = adminData.token;
  console.log('   ✓ Admin login success (Role: ADMIN, Token received, passwordHash excluded)');

  // 2b. Valid login - NGO
  const ngoLoginRes = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'ngo@demo.local', password: 'ngo123' })
  });
  assert.strictEqual(ngoLoginRes.status, 200, 'NGO login should succeed');
  const ngoData = await ngoLoginRes.json();
  assert.strictEqual(ngoData.user.role, 'NGO');
  const ngoToken = ngoData.token;
  console.log('   ✓ NGO login success (Role: NGO, Token received)');

  // 2c. Valid login - Contributor
  const contribLoginRes = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'contributor@demo.local', password: 'contributor123' })
  });
  assert.strictEqual(contribLoginRes.status, 200, 'Contributor login should succeed');
  const contribData = await contribLoginRes.json();
  assert.strictEqual(contribData.user.role, 'CONTRIBUTOR');
  const contribToken = contribData.token;
  console.log('   ✓ Contributor login success (Role: CONTRIBUTOR, Token received)');

  // 2d. Wrong password -> 401
  const wrongPassRes = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@demo.local', password: 'wrongpassword' })
  });
  assert.strictEqual(wrongPassRes.status, 401, 'Wrong password must return 401');
  console.log('   ✓ Wrong password rejected with HTTP 401');

  // 2e. Unknown email -> 401
  const unknownEmailRes = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'nonexistent@demo.local', password: 'somepassword' })
  });
  assert.strictEqual(unknownEmailRes.status, 401, 'Unknown email must return 401');
  console.log('   ✓ Unknown email rejected with HTTP 401');

  // 2f. GET /api/auth/me with valid token
  const meRes = await fetch(`${API_BASE}/auth/me`, {
    headers: { 'Authorization': `Bearer ${adminToken}` }
  });
  assert.strictEqual(meRes.status, 200, '/api/auth/me should return 200');
  const meData = await meRes.json();
  assert.strictEqual(meData.user.email, 'admin@demo.local');
  console.log('   ✓ GET /api/auth/me returns authenticated user identity');

  // 2g. Missing token -> 401
  const missingTokenRes = await fetch(`${API_BASE}/projects`);
  assert.strictEqual(missingTokenRes.status, 401, 'Missing token must return 401');
  console.log('   ✓ Missing token rejected with HTTP 401');

  // 2h. Invalid token -> 401
  const invalidTokenRes = await fetch(`${API_BASE}/projects`, {
    headers: { 'Authorization': 'Bearer invalid.token.value' }
  });
  assert.strictEqual(invalidTokenRes.status, 401, 'Invalid token must return 401');
  console.log('   ✓ Invalid token rejected with HTTP 401');

  // 2i. Registration restricts role to CONTRIBUTOR
  const testEmail = `testuser_${Date.now()}@example.com`;
  const regRes = await fetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Test Contributor',
      email: testEmail,
      password: 'password123',
      role: 'ADMIN' // Trying to register as ADMIN should be ignored
    })
  });
  assert.strictEqual(regRes.status, 201, 'Registration should return 201');
  const regData = await regRes.json();
  assert.strictEqual(regData.user.role, 'CONTRIBUTOR', 'Public registration MUST always be CONTRIBUTOR');
  console.log('   ✓ Public registration enforced as CONTRIBUTOR (privilege escalation blocked)');

  // --- 3. AUTHORIZATION TESTS ---
  console.log('\n3. Role-Based Authorization Tests (Enforcing 403 Forbidden)');

  // 3a. ADMIN endpoint + ADMIN token -> success
  const createProjRes = await fetch(`${API_BASE}/projects`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${adminToken}`
    },
    body: JSON.stringify({
      name: 'Auth Verification Reserve',
      location: 'Wayanad, Kerala',
      description: 'Project created during auth verification tests',
      status: 'published'
    })
  });
  assert.strictEqual(createProjRes.status, 201, 'Admin creating project should succeed');
  const createdProj = await createProjRes.json();
  const testProjectId = createdProj._id;
  console.log('   ✓ ADMIN endpoint + ADMIN token -> 201 Created');

  // 3b. ADMIN endpoint + NGO token -> 403
  const ngoCreateRes = await fetch(`${API_BASE}/projects`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${ngoToken}`
    },
    body: JSON.stringify({
      name: 'Unauthorized Project',
      location: 'Somewhere'
    })
  });
  assert.strictEqual(ngoCreateRes.status, 403, 'NGO creating project must return 403');
  console.log('   ✓ ADMIN endpoint + NGO token -> 403 Forbidden');

  // 3c. ADMIN endpoint + CONTRIBUTOR token -> 403
  const contribCreateRes = await fetch(`${API_BASE}/projects`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${contribToken}`
    },
    body: JSON.stringify({
      name: 'Unauthorized Project Contributor',
      location: 'Somewhere'
    })
  });
  assert.strictEqual(contribCreateRes.status, 403, 'Contributor creating project must return 403');
  console.log('   ✓ ADMIN endpoint + CONTRIBUTOR token -> 403 Forbidden');

  // 3d. Contributor submission endpoint + CONTRIBUTOR token -> success
  const contribSubFormData = new FormData();
  contribSubFormData.append('activityDescription', 'Planting verification for auth test suite.');
  contribSubFormData.append('capturedLatitude', '11.6854');
  contribSubFormData.append('capturedLongitude', '76.1320');
  contribSubFormData.append('isDemo', 'true');
  contribSubFormData.append('demoScenarioId', 'auth_test_sub');

  const samplePath = path.resolve('./sample_assets/valid-sapling-proof.png');
  const fileBuf = fs.readFileSync(samplePath);
  contribSubFormData.append('images', new Blob([fileBuf], { type: 'image/png' }), 'valid-sapling-proof.png');

  const contribSubRes = await fetch(`${API_BASE}/projects/${testProjectId}/submissions`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${contribToken}` },
    body: contribSubFormData
  });
  assert.strictEqual(contribSubRes.status, 201, 'Contributor submission must return 201');
  const createdSub = await contribSubRes.json();
  const testSubId = createdSub._id;
  console.log('   ✓ Contributor submission endpoint + CONTRIBUTOR token -> 201 Created');

  // 3e. Contributor submission endpoint + NGO token -> 403
  const ngoSubFormData = new FormData();
  ngoSubFormData.append('activityDescription', 'NGO trying to submit evidence.');
  const ngoSubRes = await fetch(`${API_BASE}/projects/${testProjectId}/submissions`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${ngoToken}` },
    body: ngoSubFormData
  });
  assert.strictEqual(ngoSubRes.status, 403, 'NGO submitting evidence must return 403');
  console.log('   ✓ Contributor submission endpoint + NGO token -> 403 Forbidden');

  // 3f. NGO review endpoint + NGO token -> success
  const ngoReviewRes = await fetch(`${API_BASE}/submissions/${testSubId}/review`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${ngoToken}`
    },
    body: JSON.stringify({
      reviewStatus: 'approved',
      reviewNote: 'Approved in Day 7A auth test'
    })
  });
  assert.strictEqual(ngoReviewRes.status, 200, 'NGO review must return 200');
  const reviewedSub = await ngoReviewRes.json();
  assert.strictEqual(reviewedSub.reviewStatus, 'approved');
  console.log('   ✓ NGO review endpoint + NGO token -> 200 OK');

  // 3g. NGO review endpoint + CONTRIBUTOR token -> 403
  const contribReviewRes = await fetch(`${API_BASE}/submissions/${testSubId}/review`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${contribToken}`
    },
    body: JSON.stringify({
      reviewStatus: 'approved'
    })
  });
  assert.strictEqual(contribReviewRes.status, 403, 'Contributor reviewing submission must return 403');
  console.log('   ✓ NGO review endpoint + CONTRIBUTOR token -> 403 Forbidden');

  // 3h. Admin demo cleanup endpoint + ADMIN token -> success
  const cleanupRes = await fetch(`${API_BASE}/submissions/demo`, {
    method: 'DELETE',
    headers: { 'Authorization': `Bearer ${adminToken}` }
  });
  assert.strictEqual(cleanupRes.status, 200, 'Admin cleanup should return 200');
  console.log('   ✓ ADMIN demo cleanup + ADMIN token -> 200 OK');

  // 3i. Admin demo cleanup endpoint + CONTRIBUTOR token -> 403
  const contribCleanupRes = await fetch(`${API_BASE}/submissions/demo`, {
    method: 'DELETE',
    headers: { 'Authorization': `Bearer ${contribToken}` }
  });
  assert.strictEqual(contribCleanupRes.status, 403, 'Contributor demo cleanup must return 403');
  console.log('   ✓ ADMIN demo cleanup + CONTRIBUTOR token -> 403 Forbidden');

  console.log('\n=== ALL DAY 7A AUTH & AUTHORIZATION ASSERTIONS PASSED! ===');
}

runAuthTests().catch((err) => {
  console.error('\n❌ Test Failed:', err);
  process.exit(1);
});
