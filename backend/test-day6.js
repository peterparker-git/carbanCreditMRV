import assert from 'assert';
import fs from 'fs';
import path from 'path';

const API_BASE = 'http://localhost:5000/api';

async function loginUser(email, password) {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  if (!res.ok) {
    throw new Error(`Login failed for ${email}: ${res.status}`);
  }
  const data = await res.json();
  return data.token;
}

async function runTests() {
  console.log('--- DAY 6 AUTOMATED API VERIFICATION (WITH AUTHENTICATION) ---');

  // 1. Health check (Public)
  const healthRes = await fetch(`${API_BASE}/health`);
  assert.strictEqual(healthRes.status, 200, 'Health check should return 200');
  const health = await healthRes.json();
  assert.strictEqual(health.database, 'connected', 'Database should be connected');
  console.log('✓ Health Check Passed:', health);

  // Authenticate demo roles
  console.log('Authenticating demo roles for test execution...');
  const adminToken = await loginUser('admin@demo.local', 'admin123');
  const ngoToken = await loginUser('ngo@demo.local', 'ngo123');
  const contribToken = await loginUser('contributor@demo.local', 'contributor123');
  console.log('✓ Authenticated: Admin, NGO, and Contributor tokens obtained.');

  // 2. Fetch published projects (Authenticated)
  const projRes = await fetch(`${API_BASE}/projects?status=published`, {
    headers: { 'Authorization': `Bearer ${contribToken}` }
  });
  assert.strictEqual(projRes.status, 200, 'Published projects should return 200');
  let projects = await projRes.json();

  // If no projects exist yet, create one using admin token
  let targetProject;
  if (!projects || projects.length === 0) {
    const createRes = await fetch(`${API_BASE}/projects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        name: 'Wayanad Agroforestry Reserve',
        location: 'Wayanad, Kerala, India',
        description: 'Baseline restoration project for automated regression testing.',
        latitude: 11.6854,
        longitude: 76.1320,
        status: 'published'
      })
    });
    assert.strictEqual(createRes.status, 201, 'Should create published project');
    targetProject = await createRes.json();
  } else {
    targetProject = projects[0];
  }
  assert.ok(targetProject, 'Target project must exist');
  console.log(`✓ Target Published Project Found: "${targetProject.name}" (${targetProject._id})`);

  // Count baseline ordinary submissions (NGO role)
  const subResBefore = await fetch(`${API_BASE}/submissions`, {
    headers: { 'Authorization': `Bearer ${ngoToken}` }
  });
  const initialSubs = await subResBefore.json();
  const initialCount = initialSubs.length;
  console.log(`✓ Initial Submissions Count: ${initialCount}`);

  // 3. Test Scenario 1: Valid Evidence Submission (Contributor role)
  const validFormData = new FormData();
  validFormData.append('contributorId', 'Demo Contributor - Field Unit A');
  validFormData.append('activityDescription', 'Day 6 automated test: 120 native saplings planted with drip irrigation.');
  validFormData.append('capturedLatitude', '11.6854');
  validFormData.append('capturedLongitude', '76.1320');
  validFormData.append('isDemo', 'true');
  validFormData.append('demoScenarioId', 'valid_evidence');

  const samplePath = path.resolve('./sample_assets/valid-sapling-proof.png');
  const fileBuf1 = fs.readFileSync(samplePath);
  validFormData.append('images', new Blob([fileBuf1], { type: 'image/png' }), 'valid-sapling-proof.png');

  const s1Res = await fetch(`${API_BASE}/projects/${targetProject._id}/submissions`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${contribToken}` },
    body: validFormData
  });
  assert.strictEqual(s1Res.status, 201, 'Scenario 1 should return 201 Created');
  const s1Data = await s1Res.json();
  assert.strictEqual(s1Data.reviewStatus, 'pending', 'Scenario 1 initial reviewStatus must be pending');
  assert.strictEqual(s1Data.aiStatus, 'not_started', 'Scenario 1 aiStatus must be not_started');
  assert.strictEqual(s1Data.locationCheckStatus, 'not_checked', 'Scenario 1 locationCheckStatus must be not_checked');
  assert.strictEqual(s1Data.evidenceFiles.length, 1, 'Scenario 1 should have 1 attached image');
  assert.strictEqual(s1Data.isDemo, true, 'Scenario 1 should be flagged as isDemo');
  console.log('✓ Scenario 1 Valid Submission Passed (ID:', s1Data._id, ')');

  // 4. Test Scenario 2: Multiple Evidence Photos (Contributor role)
  const multiFormData = new FormData();
  multiFormData.append('contributorId', 'Demo Contributor - Field Unit B');
  multiFormData.append('activityDescription', 'Day 6 automated test: Multi-stage documentation with 3 photos.');
  multiFormData.append('capturedLatitude', '11.6860');
  multiFormData.append('capturedLongitude', '76.1335');
  multiFormData.append('isDemo', 'true');
  multiFormData.append('demoScenarioId', 'multiple_photos');

  const p1 = fs.readFileSync(path.resolve('./sample_assets/multi-proof-1-soil-prep.png'));
  const p2 = fs.readFileSync(path.resolve('./sample_assets/multi-proof-2-planting.png'));
  const p3 = fs.readFileSync(path.resolve('./sample_assets/multi-proof-3-canopy.png'));
  multiFormData.append('images', new Blob([p1], { type: 'image/png' }), 'multi-proof-1-soil-prep.png');
  multiFormData.append('images', new Blob([p2], { type: 'image/png' }), 'multi-proof-2-planting.png');
  multiFormData.append('images', new Blob([p3], { type: 'image/png' }), 'multi-proof-3-canopy.png');

  const s2Res = await fetch(`${API_BASE}/projects/${targetProject._id}/submissions`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${contribToken}` },
    body: multiFormData
  });
  assert.strictEqual(s2Res.status, 201, 'Scenario 2 should return 201 Created');
  const s2Data = await s2Res.json();
  assert.strictEqual(s2Data.evidenceFiles.length, 3, 'Scenario 2 should have 3 attached images');
  console.log('✓ Scenario 2 Multiple Evidence Photos Passed (3 files stored, ID:', s2Data._id, ')');

  // 5. Test Scenario 3: Outside Boundary Case (Simulated) (Contributor role)
  const boundaryFormData = new FormData();
  boundaryFormData.append('contributorId', 'Demo Contributor - Simulated Boundary Test');
  boundaryFormData.append(
    'activityDescription',
    '[SIMULATED SCENARIO - OUTSIDE BOUNDARY] Planted 80 mangrove saplings in buffer zone. Coordinates simulate outside-boundary.'
  );
  boundaryFormData.append('capturedLatitude', '12.9716');
  boundaryFormData.append('capturedLongitude', '77.5946');
  boundaryFormData.append('isDemo', 'true');
  boundaryFormData.append('demoScenarioId', 'outside_boundary');

  const bImg = fs.readFileSync(path.resolve('./sample_assets/simulated-boundary-photo.png'));
  boundaryFormData.append('images', new Blob([bImg], { type: 'image/png' }), 'simulated-boundary-photo.png');

  const s3Res = await fetch(`${API_BASE}/projects/${targetProject._id}/submissions`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${contribToken}` },
    body: boundaryFormData
  });
  assert.strictEqual(s3Res.status, 201, 'Scenario 3 should return 201 Created');
  const s3Data = await s3Res.json();
  assert.strictEqual(s3Data.locationCheckStatus, 'not_checked', 'Scenario 3 locationCheckStatus must honestly remain not_checked');
  console.log('✓ Scenario 3 Simulated Outside-Boundary Passed (Location check not_checked preserved, ID:', s3Data._id, ')');

  // 6. Test Scenario 4: Unclear Evidence & Transition to Field Review (Contributor role + NGO review)
  const unclearFormData = new FormData();
  unclearFormData.append('contributorId', 'Demo Contributor - Unclear Proof Simulation');
  unclearFormData.append(
    'activityDescription',
    '[SIMULATED SCENARIO - UNCLEAR EVIDENCE] Aerial survey photo taken during severe fog and glare. Candidate for ground audit.'
  );
  unclearFormData.append('capturedLatitude', '11.6872');
  unclearFormData.append('capturedLongitude', '76.1340');
  unclearFormData.append('isDemo', 'true');
  unclearFormData.append('demoScenarioId', 'unclear_evidence');

  const uImg = fs.readFileSync(path.resolve('./sample_assets/unclear-glare-evidence.png'));
  unclearFormData.append('images', new Blob([uImg], { type: 'image/png' }), 'unclear-glare-evidence.png');

  const s4Res = await fetch(`${API_BASE}/projects/${targetProject._id}/submissions`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${contribToken}` },
    body: unclearFormData
  });
  assert.strictEqual(s4Res.status, 201, 'Scenario 4 should return 201 Created');
  const s4Data = await s4Res.json();
  assert.strictEqual(s4Data.aiStatus, 'not_started', 'Scenario 4 aiStatus must remain not_started (no fake AI predictions)');
  console.log('✓ Scenario 4 Unclear Evidence Submission Passed (ID:', s4Data._id, ')');

  // Test field review transition via real review API (NGO role)
  const reviewRes = await fetch(`${API_BASE}/submissions/${s4Data._id}/review`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${ngoToken}`
    },
    body: JSON.stringify({
      reviewStatus: 'field_review',
      reviewNote: 'Ground audit required: High glare and fog in evidence images.'
    })
  });
  assert.strictEqual(reviewRes.status, 200, 'Review update should return 200');
  const reviewedS4 = await reviewRes.json();
  assert.strictEqual(reviewedS4.reviewStatus, 'field_review', 'Status must be updated to field_review');
  assert.ok(reviewedS4.reviewedAt, 'reviewedAt timestamp must be recorded');
  console.log('✓ Scenario 4 Field Review Transition API Passed');

  // 7. Test Scenario 5: Invalid Evidence Rejection (Contributor role)
  const invalidFormData = new FormData();
  invalidFormData.append('contributorId', 'Demo Contributor - Validation Test');
  invalidFormData.append('activityDescription', 'Testing invalid text file upload.');
  invalidFormData.append('isDemo', 'true');
  invalidFormData.append('demoScenarioId', 'invalid_evidence');

  const invalidText = fs.readFileSync(path.resolve('./sample_assets/invalid-sample-document.txt'));
  invalidFormData.append('images', new Blob([invalidText], { type: 'text/plain' }), 'invalid-sample-document.txt');

  const s5Res = await fetch(`${API_BASE}/projects/${targetProject._id}/submissions`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${contribToken}` },
    body: invalidFormData
  });
  assert.strictEqual(s5Res.status, 400, 'Invalid evidence must be rejected with HTTP 400');
  const s5Data = await s5Res.json();
  assert.ok(s5Data.error.includes('Unsupported file type'), 'Error message must specify unsupported file type');
  console.log(`✓ Scenario 5 Invalid Evidence Rejection Passed: HTTP 400 "${s5Data.error}"`);

  // 8. Test Safe Demo Cleanup Endpoint (Admin role)
  const cleanupRes = await fetch(`${API_BASE}/submissions/demo`, {
    method: 'DELETE',
    headers: { 'Authorization': `Bearer ${adminToken}` }
  });
  assert.strictEqual(cleanupRes.status, 200, 'Demo cleanup should return 200');
  const cleanupData = await cleanupRes.json();
  assert.ok(cleanupData.deletedCount >= 4, 'Should have cleaned up the demo submissions');
  console.log(`✓ Demo Submissions Cleaned Up Safely (${cleanupData.deletedCount} demo records deleted)`);

  // 9. Verify baseline ordinary submissions remain intact (NGO role)
  const subResAfter = await fetch(`${API_BASE}/submissions`, {
    headers: { 'Authorization': `Bearer ${ngoToken}` }
  });
  const finalSubs = await subResAfter.json();
  assert.strictEqual(finalSubs.length, initialCount, 'Ordinary non-demo submissions must remain strictly intact');
  console.log(`✓ Data Integrity Verified: Exactly ${finalSubs.length} ordinary submissions preserved.`);

  console.log('\n--- ALL DAY 6 AUTOMATED API ASSERTIONS PASSED! ---');
  process.exit(0);
}

runTests().catch((err) => {
  console.error('Test Failed:', err);
  process.exit(1);
});
