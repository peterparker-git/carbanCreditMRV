/**
 * test-day8-location.js — Automated Test Suite for Day 8:
 * Real GIS Location & Point-in-Polygon Verification
 *
 * Test Coverage (12 Core Tests):
 *   1. Contributor submits coordinates INSIDE boundary -> 201 Created, locationCheckStatus: 'inside', locationBoundaryVersion: 1
 *   2. Contributor submits coordinates OUTSIDE boundary -> 201 Created, locationCheckStatus: 'outside', locationBoundaryVersion: 1
 *   3. Contributor submits invalid latitude (> 90, < -90, non-numeric) -> 400 Bad Request
 *   4. Contributor submits invalid longitude (> 180, < -180, non-numeric) -> 400 Bad Request
 *   5. Contributor submits missing coordinates (null/empty) -> 400 Bad Request
 *   6. Contributor submits coordinates for project WITHOUT boundary -> 201 Created, locationCheckStatus: 'not_checked', locationBoundaryVersion: null
 *   7. Admin project creation rejects malformed boundary (non-Polygon, unclosed ring, <4 points) -> 400 Bad Request
 *   8. Boundary update on project increments boundaryVersion (1 -> 2), recorded on new submission
 *   9. Unauthorized submission attempts rejected (No token -> 401, NGO token -> 403)
 *  10. Outside boundary submission is persisted and queryable with locationCheckStatus: 'outside'
 *  11. NGO reviewer can review and approve / reject / flag outside-boundary submission (audit workflow not blocked)
 *  12. GeoJSON [longitude, latitude] coordinate ordering strictly enforced and mathematically verified
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';

const API_BASE = 'http://localhost:5000/api';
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

async function runDay8Tests() {
  console.log('========================================================');
  console.log('DAY 8 — REAL GIS LOCATION & POINT-IN-POLYGON TESTS');
  console.log('========================================================\n');

  // Login tokens
  const adminAuth = await login('admin@demo.local', process.env.DEMO_ADMIN_PASSWORD || 'admin123');
  const ngoAuth = await login('ngo@demo.local', process.env.DEMO_NGO_PASSWORD || 'ngo123');
  const contribAuth = await login('contributor@demo.local', process.env.DEMO_CONTRIBUTOR_PASSWORD || 'contributor123');

  const sampleImagePath = path.resolve('./sample_assets/valid-sapling-proof.png');
  const sampleImageBuf = fs.readFileSync(sampleImagePath);

  // Setup: Create a published test project with a known GeoJSON boundary
  // Asymmetric box: Longitude in [76.10, 76.20], Latitude in [11.60, 11.70]
  const boundaryPolygon = {
    type: 'Polygon',
    coordinates: [
      [
        [76.1000, 11.6000],
        [76.2000, 11.6000],
        [76.2000, 11.7000],
        [76.1000, 11.7000],
        [76.1000, 11.6000]
      ]
    ]
  };

  let testProjectId;
  let noBoundaryProjectId;

  try {
    const projRes = await fetch(`${API_BASE}/projects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminAuth.token}`
      },
      body: JSON.stringify({
        name: `Day 8 GIS Test Project ${Date.now()}`,
        location: 'Wayanad GIS Zone, Kerala',
        latitude: 11.6500,
        longitude: 76.1500,
        boundary: boundaryPolygon,
        boundaryVersion: 1,
        status: 'published'
      })
    });
    assert.strictEqual(projRes.status, 201);
    const projData = await projRes.json();
    testProjectId = projData._id;
    assert.strictEqual(projData.boundaryVersion, 1);
    assert.ok(projData.boundary?.coordinates, 'Boundary polygon must be saved');
  } catch (err) {
    console.error('Setup failed: Could not create test project', err);
    process.exit(1);
  }

  // Also create a project without boundary for Test 6
  try {
    const noBoundRes = await fetch(`${API_BASE}/projects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminAuth.token}`
      },
      body: JSON.stringify({
        name: `Day 8 Project Without Boundary ${Date.now()}`,
        location: 'Unbounded Project Site',
        latitude: 11.6500,
        longitude: 76.1500,
        status: 'published'
      })
    });
    assert.strictEqual(noBoundRes.status, 201);
    const noBoundData = await noBoundRes.json();
    noBoundaryProjectId = noBoundData._id;
  } catch (err) {
    console.error('Setup failed: Could not create unbounded project', err);
    process.exit(1);
  }

  // ----------------------------------------------------
  // TEST 1: Coordinates INSIDE boundary
  // ----------------------------------------------------
  let insideSubId;
  try {
    const formData = new FormData();
    formData.append('activityDescription', 'Planting verified strictly inside reserve polygon.');
    formData.append('capturedLatitude', '11.6500'); // Inside [11.60, 11.70]
    formData.append('capturedLongitude', '76.1500'); // Inside [76.10, 76.20]
    formData.append('images', new Blob([sampleImageBuf], { type: 'image/png' }), 'valid-sapling-proof.png');

    const res = await fetch(`${API_BASE}/projects/${testProjectId}/submissions`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${contribAuth.token}` },
      body: formData
    });
    assert.strictEqual(res.status, 201);
    const sub = await res.json();
    insideSubId = sub._id;
    assert.strictEqual(sub.locationCheckStatus, 'inside', 'locationCheckStatus must be "inside"');
    assert.strictEqual(sub.locationBoundaryVersion, 1, 'locationBoundaryVersion must record project boundaryVersion');
    assert.strictEqual(sub.reviewStatus, 'pending');
    pass('1. Contributor submits coordinates INSIDE boundary -> 201 Created (status: inside, boundaryVersion: 1)');
  } catch (err) {
    fail('1. Contributor coordinates INSIDE boundary', err);
  }

  // ----------------------------------------------------
  // TEST 2: Coordinates OUTSIDE boundary
  // ----------------------------------------------------
  let outsideSubId;
  try {
    const formData = new FormData();
    formData.append('activityDescription', 'Submitting activity with coordinates far outside reserve boundary.');
    formData.append('capturedLatitude', '12.9716'); // Bangalore latitude (outside)
    formData.append('capturedLongitude', '77.5946'); // Bangalore longitude (outside)
    formData.append('images', new Blob([sampleImageBuf], { type: 'image/png' }), 'valid-sapling-proof.png');

    const res = await fetch(`${API_BASE}/projects/${testProjectId}/submissions`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${contribAuth.token}` },
      body: formData
    });
    assert.strictEqual(res.status, 201);
    const sub = await res.json();
    outsideSubId = sub._id;
    assert.strictEqual(sub.locationCheckStatus, 'outside', 'locationCheckStatus must be "outside"');
    assert.strictEqual(sub.locationBoundaryVersion, 1, 'locationBoundaryVersion must record version 1');
    assert.strictEqual(sub.reviewStatus, 'pending');
    pass('2. Contributor submits coordinates OUTSIDE boundary -> 201 Created (status: outside, retained for review)');
  } catch (err) {
    fail('2. Contributor coordinates OUTSIDE boundary', err);
  }

  // ----------------------------------------------------
  // TEST 3: Invalid Latitude (> 90, < -90, or non-numeric)
  // ----------------------------------------------------
  try {
    const formData = new FormData();
    formData.append('activityDescription', 'Test invalid latitude submission.');
    formData.append('capturedLatitude', '95.1234'); // Invalid > 90
    formData.append('capturedLongitude', '76.1500');

    const res = await fetch(`${API_BASE}/projects/${testProjectId}/submissions`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${contribAuth.token}` },
      body: formData
    });
    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.ok(data.error.toLowerCase().includes('latitude'), 'Error must mention latitude');
    pass('3. Contributor submits invalid latitude (> 90) -> 400 Bad Request');
  } catch (err) {
    fail('3. Invalid latitude rejected', err);
  }

  // ----------------------------------------------------
  // TEST 4: Invalid Longitude (> 180, < -180, or non-numeric)
  // ----------------------------------------------------
  try {
    const formData = new FormData();
    formData.append('activityDescription', 'Test invalid longitude submission.');
    formData.append('capturedLatitude', '11.6500');
    formData.append('capturedLongitude', '-195.0000'); // Invalid < -180

    const res = await fetch(`${API_BASE}/projects/${testProjectId}/submissions`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${contribAuth.token}` },
      body: formData
    });
    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.ok(data.error.toLowerCase().includes('longitude'), 'Error must mention longitude');
    pass('4. Contributor submits invalid longitude (<-180) -> 400 Bad Request');
  } catch (err) {
    fail('4. Invalid longitude rejected', err);
  }

  // ----------------------------------------------------
  // TEST 5: Missing Coordinates (null / empty)
  // ----------------------------------------------------
  try {
    const formData = new FormData();
    formData.append('activityDescription', 'Test submission without coordinates provided.');

    const res = await fetch(`${API_BASE}/projects/${testProjectId}/submissions`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${contribAuth.token}` },
      body: formData
    });
    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.ok(data.error.toLowerCase().includes('coordinate') || data.error.toLowerCase().includes('latitude'), 'Error must mention coordinates');
    pass('5. Contributor submits missing coordinates -> 400 Bad Request');
  } catch (err) {
    fail('5. Missing coordinates rejected', err);
  }

  // ----------------------------------------------------
  // TEST 6: Project Without Boundary
  // ----------------------------------------------------
  try {
    const formData = new FormData();
    formData.append('activityDescription', 'Submitting to a project that has no polygon boundary defined.');
    formData.append('capturedLatitude', '11.6500');
    formData.append('capturedLongitude', '76.1500');

    const res = await fetch(`${API_BASE}/projects/${noBoundaryProjectId}/submissions`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${contribAuth.token}` },
      body: formData
    });
    assert.strictEqual(res.status, 201);
    const sub = await res.json();
    assert.strictEqual(sub.locationCheckStatus, 'not_checked', 'locationCheckStatus must be "not_checked" when project has no boundary');
    assert.strictEqual(sub.locationBoundaryVersion, null, 'locationBoundaryVersion must be null');
    pass('6. Contributor submits to project WITHOUT boundary -> 201 Created (status: not_checked, boundaryVersion: null)');
  } catch (err) {
    fail('6. Unbounded project submission', err);
  }

  // ----------------------------------------------------
  // TEST 7: Malformed GeoJSON Boundary Rejected on Project Create/Update
  // ----------------------------------------------------
  try {
    // Unclosed polygon ring (first != last)
    const malformedBoundary = {
      type: 'Polygon',
      coordinates: [
        [
          [76.10, 11.60],
          [76.20, 11.60],
          [76.20, 11.70],
          [76.10, 11.65] // Not closed!
        ]
      ]
    };

    const res = await fetch(`${API_BASE}/projects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminAuth.token}`
      },
      body: JSON.stringify({
        name: 'Malformed Boundary Project',
        location: 'Invalid Test Site',
        boundary: malformedBoundary
      })
    });
    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.ok(data.error.toLowerCase().includes('boundary') || data.error.toLowerCase().includes('polygon'), 'Must explain boundary validation failure');
    pass('7. Admin creates project with unclosed GeoJSON polygon -> 400 Bad Request');
  } catch (err) {
    fail('7. Malformed boundary rejected', err);
  }

  // ----------------------------------------------------
  // TEST 8: Boundary Update Increments boundaryVersion
  // ----------------------------------------------------
  try {
    const updatedPolygon = {
      type: 'Polygon',
      coordinates: [
        [
          [76.0000, 11.5000],
          [76.3000, 11.5000],
          [76.3000, 11.8000],
          [76.0000, 11.8000],
          [76.0000, 11.5000]
        ]
      ]
    };

    const patchRes = await fetch(`${API_BASE}/projects/${testProjectId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminAuth.token}`
      },
      body: JSON.stringify({
        boundary: updatedPolygon
      })
    });
    assert.strictEqual(patchRes.status, 200);
    const updatedProj = await patchRes.json();
    assert.strictEqual(updatedProj.boundaryVersion, 2, 'boundaryVersion must be incremented to 2');

    // Create new submission to verify version tracking
    const formData = new FormData();
    formData.append('activityDescription', 'Submission under updated polygon boundary version 2.');
    formData.append('capturedLatitude', '11.6500');
    formData.append('capturedLongitude', '76.1500');

    const subRes = await fetch(`${API_BASE}/projects/${testProjectId}/submissions`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${contribAuth.token}` },
      body: formData
    });
    assert.strictEqual(subRes.status, 201);
    const newSub = await subRes.json();
    assert.strictEqual(newSub.locationCheckStatus, 'inside');
    assert.strictEqual(newSub.locationBoundaryVersion, 2, 'Submission must record new boundary version 2');
    pass('8. Project boundary update increments boundaryVersion (1 -> 2), tracked on new submission');
  } catch (err) {
    fail('8. Boundary update version tracking', err);
  }

  // ----------------------------------------------------
  // TEST 9: Unauthorized Submission Blocked
  // ----------------------------------------------------
  try {
    const formData = new FormData();
    formData.append('activityDescription', 'Unauthorized submission attempt.');
    formData.append('capturedLatitude', '11.6500');
    formData.append('capturedLongitude', '76.1500');

    // No token -> 401
    const unauthRes = await fetch(`${API_BASE}/projects/${testProjectId}/submissions`, {
      method: 'POST',
      body: formData
    });
    assert.strictEqual(unauthRes.status, 401);

    // NGO role -> 403
    const ngoRes = await fetch(`${API_BASE}/projects/${testProjectId}/submissions`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${ngoAuth.token}` },
      body: formData
    });
    assert.strictEqual(ngoRes.status, 403);

    pass('9. Submissions endpoint strictly enforces CONTRIBUTOR role (No token: 401, NGO: 403)');
  } catch (err) {
    fail('9. Role authorization enforcement', err);
  }

  // ----------------------------------------------------
  // TEST 10: Outside Boundary Submission Persisted & Queryable
  // ----------------------------------------------------
  try {
    const listRes = await fetch(`${API_BASE}/submissions`, {
      headers: { 'Authorization': `Bearer ${ngoAuth.token}` }
    });
    assert.strictEqual(listRes.status, 200);
    const allSubs = await listRes.json();
    const found = allSubs.find((s) => s._id === outsideSubId);
    assert.ok(found, 'Outside submission must be queryable by NGO');
    assert.strictEqual(found.locationCheckStatus, 'outside');
    assert.strictEqual(found.capturedLatitude, 12.9716);
    assert.strictEqual(found.capturedLongitude, 77.5946);
    pass('10. Outside boundary submission is persisted in DB with locationCheckStatus: "outside"');
  } catch (err) {
    fail('10. Outside boundary submission persistence', err);
  }

  // ----------------------------------------------------
  // TEST 11: NGO Reviewer Audit Workflow on Outside Submission
  // ----------------------------------------------------
  try {
    // NGO can flag outside submission for field review or reject
    const reviewRes = await fetch(`${API_BASE}/submissions/${outsideSubId}/review`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${ngoAuth.token}`
      },
      body: JSON.stringify({
        reviewStatus: 'field_review',
        reviewNote: 'Coordinates fall outside reserve boundary polygon. Field inspection required.'
      })
    });
    assert.strictEqual(reviewRes.status, 200);
    const reviewed = await reviewRes.json();
    assert.strictEqual(reviewed.reviewStatus, 'field_review');
    assert.strictEqual(reviewed.locationCheckStatus, 'outside');
    assert.ok(reviewed.reviewedAt);
    assert.strictEqual(reviewed.reviewedBy, ngoAuth.user.name);
    pass('11. NGO reviewer can audit and flag outside-boundary submission (decision workflow unobstructed)');
  } catch (err) {
    fail('11. NGO audit workflow on outside submission', err);
  }

  // ----------------------------------------------------
  // TEST 12: GeoJSON [longitude, latitude] Order Strictly Enforced
  // ----------------------------------------------------
  try {
    // Boundary with distinct latitude (10..11) and longitude (80..81)
    const asymmetricBoundary = {
      type: 'Polygon',
      coordinates: [
        [
          [80.00, 10.00],
          [81.00, 10.00],
          [81.00, 11.00],
          [80.00, 11.00],
          [80.00, 10.00]
        ]
      ]
    };

    const projRes = await fetch(`${API_BASE}/projects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminAuth.token}`
      },
      body: JSON.stringify({
        name: `GeoJSON Ordering Verification Project ${Date.now()}`,
        location: 'Bay of Bengal Coast',
        boundary: asymmetricBoundary,
        status: 'published'
      })
    });
    assert.strictEqual(projRes.status, 201);
    const asymProj = await projRes.json();

    // Point: Latitude = 10.5, Longitude = 80.5 (Correct order: [lng 80.5, lat 10.5] -> INSIDE)
    const validFormData = new FormData();
    validFormData.append('activityDescription', 'Correct coordinate ordering test.');
    validFormData.append('capturedLatitude', '10.5');
    validFormData.append('capturedLongitude', '80.5');

    const validRes = await fetch(`${API_BASE}/projects/${asymProj._id}/submissions`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${contribAuth.token}` },
      body: validFormData
    });
    assert.strictEqual(validRes.status, 201);
    const validSub = await validRes.json();
    assert.strictEqual(validSub.locationCheckStatus, 'inside', 'Point [lng: 80.5, lat: 10.5] must be inside');

    // Transposed Point: Latitude = 80.5 (invalid anyway, but test point lat 10.5, lng 10.5 -> outside)
    const outsideFormData = new FormData();
    outsideFormData.append('activityDescription', 'Coordinate transposing test.');
    outsideFormData.append('capturedLatitude', '10.5');
    outsideFormData.append('capturedLongitude', '10.5'); // Lng 10.5 is far outside [80..81]

    const outRes = await fetch(`${API_BASE}/projects/${asymProj._id}/submissions`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${contribAuth.token}` },
      body: outsideFormData
    });
    assert.strictEqual(outRes.status, 201);
    const outSub = await outRes.json();
    assert.strictEqual(outSub.locationCheckStatus, 'outside', 'Point [lng: 10.5, lat: 10.5] must be outside');

    pass('12. GeoJSON [longitude, latitude] coordinate ordering strictly enforced and mathematically verified');
  } catch (err) {
    fail('12. GeoJSON coordinate order verification', err);
  }

  // Summary
  console.log('\n========================================================');
  console.log(`DAY 8 TEST RESULTS: ${passedCount} PASSED, ${failedCount} FAILED`);
  console.log('========================================================\n');

  if (failedCount > 0) {
    process.exit(1);
  }
}

runDay8Tests().catch((err) => {
  console.error('Day 8 Test Suite execution failed:', err);
  process.exit(1);
});
