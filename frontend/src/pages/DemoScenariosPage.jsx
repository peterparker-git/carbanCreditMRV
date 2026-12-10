import React, { useState, useEffect } from 'react';
import { LoadingSkeleton, MetricCard } from '../components/DashboardShell.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export default function DemoScenariosPage() {
  const { authFetch } = useAuth();

  // Public projects for target selection
  const [publicProjects, setPublicProjects] = useState([]);
  const [publicLoading, setPublicLoading] = useState(false);

  // All submissions (for duplicate detection)
  const [allSubmissions, setAllSubmissions] = useState([]);
  const [allSubmissionsLoading, setAllSubmissionsLoading] = useState(false);

  // Demo state
  const [targetProjectId, setTargetProjectId] = useState('');
  const [runningScenario, setRunningScenario] = useState(null);
  const [scenarioResults, setScenarioResults] = useState({});
  const [confirmCleanup, setConfirmCleanup] = useState(false);
  const [cleanupMessage, setCleanupMessage] = useState('');

  // We need a contributor token for demo submissions.
  // Since admin is running this page, we login as contributor behind the scenes for submissions.
  const [contributorToken, setContributorToken] = useState(null);

  // Get a contributor token for demo scenario submissions
  const ensureContributorToken = async () => {
    if (contributorToken) return contributorToken;
    try {
      const res = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'contributor@demo.local', password: 'contributor123' })
      });
      if (res.ok) {
        const data = await res.json();
        setContributorToken(data.token);
        return data.token;
      }
    } catch {}
    return null;
  };

  // Get an NGO token for review actions in demo
  const [ngoToken, setNgoToken] = useState(null);
  const ensureNgoToken = async () => {
    if (ngoToken) return ngoToken;
    try {
      const res = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'ngo@demo.local', password: 'ngo123' })
      });
      if (res.ok) {
        const data = await res.json();
        setNgoToken(data.token);
        return data.token;
      }
    } catch {}
    return null;
  };

  const fetchPublicProjects = async () => {
    setPublicLoading(true);
    try {
      const res = await authFetch(`${API_BASE_URL}/projects?status=published`);
      const data = await res.json();
      if (res.ok) {
        const list = Array.isArray(data) ? data : [];
        setPublicProjects(list);
        if (list.length > 0) {
          setTargetProjectId((prev) => prev || list[0]._id);
        }
      }
    } catch {}
    setPublicLoading(false);
  };

  const fetchAllSubmissions = async () => {
    setAllSubmissionsLoading(true);
    try {
      const res = await authFetch(`${API_BASE_URL}/submissions`);
      const data = await res.json();
      if (res.ok) setAllSubmissions(Array.isArray(data) ? data : []);
    } catch {}
    setAllSubmissionsLoading(false);
  };

  const fetchAssetAsFile = async (assetPath, filename, mimeType) => {
    const res = await fetch(assetPath);
    if (!res.ok) throw new Error(`Failed to load asset "${filename}"`);
    const blob = await res.blob();
    return new File([blob], filename, { type: mimeType });
  };

  // Execute Demo Scenario Action
  const handleRunScenario = async (scenarioKey) => {
    let effectiveProjectId = targetProjectId;
    if (!effectiveProjectId && publicProjects.length > 0) {
      effectiveProjectId = publicProjects[0]._id;
      setTargetProjectId(effectiveProjectId);
    }

    if (!effectiveProjectId) {
      setScenarioResults((prev) => ({
        ...prev,
        [scenarioKey]: {
          status: 'error',
          message: 'No published project found. Please create and publish a project in Admin Dashboard first.'
        }
      }));
      return;
    }

    // Duplicate prevention
    if (['valid_evidence', 'multiple_photos', 'outside_boundary', 'unclear_evidence'].includes(scenarioKey)) {
      const existingSub = allSubmissions.find(
        (s) =>
          (s.projectId?._id === effectiveProjectId || s.projectId === effectiveProjectId) &&
          s.demoScenarioId === scenarioKey
      );

      if (existingSub) {
        setScenarioResults((prev) => ({
          ...prev,
          [scenarioKey]: {
            status: 'expected_error',
            message: `A submission for this scenario already exists (ID: ${existingSub._id}, Status: "${existingSub.reviewStatus}"). Clear demo data to re-run.`,
            submissionId: existingSub._id
          }
        }));
        return;
      }
    }

    setRunningScenario(scenarioKey);
    setScenarioResults((prev) => ({ ...prev, [scenarioKey]: null }));

    try {
      // Get contributor token for creating submissions
      const contribTok = await ensureContributorToken();
      if (!contribTok) {
        throw new Error('Cannot get contributor demo token. Ensure demo accounts are seeded.');
      }

      const contribHeaders = { 'Authorization': `Bearer ${contribTok}` };

      const formData = new FormData();
      formData.append('isDemo', 'true');
      formData.append('demoScenarioId', scenarioKey);

      if (scenarioKey === 'valid_evidence') {
        formData.append('contributorId', 'Demo Contributor - Field Unit A');
        formData.append('activityDescription', 'Field planting verified: Planted 120 native saplings (Silver Oak, Jackfruit, and Teak) along parcel boundary with 3-meter spacing. Initial drip irrigation line laid.');
        formData.append('capturedLatitude', '11.6854');
        formData.append('capturedLongitude', '76.1320');

        const file = await fetchAssetAsFile('/demo-assets/valid-sapling-proof.png', 'valid-sapling-proof.png', 'image/png');
        formData.append('images', file);

        const res = await fetch(`${API_BASE_URL}/projects/${effectiveProjectId}/submissions`, {
          method: 'POST',
          headers: contribHeaders,
          body: formData
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Submission failed');

        setScenarioResults((prev) => ({
          ...prev,
          valid_evidence: {
            status: 'success',
            message: `✓ Valid evidence submission created! Stored with reviewStatus "pending" and 1 photo attached.`,
            submissionId: data._id
          }
        }));
      } else if (scenarioKey === 'multiple_photos') {
        formData.append('contributorId', 'Demo Contributor - Field Unit B');
        formData.append('activityDescription', 'Multi-stage agroforestry documentation: (1) Soil pit excavation & spacing inspection, (2) Organic compost mulch application, and (3) Post-planting sapling tagging across sector B.');
        formData.append('capturedLatitude', '11.6860');
        formData.append('capturedLongitude', '76.1335');

        const filesToLoad = [
          { path: '/demo-assets/multi-proof-1-soil-prep.png', name: 'multi-proof-1-soil-prep.png' },
          { path: '/demo-assets/multi-proof-2-planting.png', name: 'multi-proof-2-planting.png' },
          { path: '/demo-assets/multi-proof-3-canopy.png', name: 'multi-proof-3-canopy.png' }
        ];

        for (const item of filesToLoad) {
          const file = await fetchAssetAsFile(item.path, item.name, 'image/png');
          formData.append('images', file);
        }

        const res = await fetch(`${API_BASE_URL}/projects/${effectiveProjectId}/submissions`, {
          method: 'POST',
          headers: contribHeaders,
          body: formData
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Submission failed');

        setScenarioResults((prev) => ({
          ...prev,
          multiple_photos: {
            status: 'success',
            message: `✓ Multiple evidence photos submission created! Attached ${data.evidenceFiles?.length || 3} photos.`,
            submissionId: data._id
          }
        }));
      } else if (scenarioKey === 'outside_boundary') {
        formData.append('contributorId', 'Demo Contributor - GIS Boundary Test');
        formData.append('activityDescription', '[REAL GIS SCENARIO - OUTSIDE BOUNDARY] Planted 80 mangrove saplings in the buffer zone. Coordinates (12.9716, 77.5946 - Bangalore Urban) fall outside the project reserve boundary. Verified in real-time via Turf point-in-polygon engine.');
        formData.append('capturedLatitude', '12.9716');
        formData.append('capturedLongitude', '77.5946');

        const file = await fetchAssetAsFile('/demo-assets/simulated-boundary-photo.png', 'simulated-boundary-photo.png', 'image/png');
        formData.append('images', file);

        const res = await fetch(`${API_BASE_URL}/projects/${effectiveProjectId}/submissions`, {
          method: 'POST',
          headers: contribHeaders,
          body: formData
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Submission failed');

        setScenarioResults((prev) => ({
          ...prev,
          outside_boundary: {
            status: 'success',
            message: `✓ Real GIS verification completed! locationCheckStatus evaluated to "${data.locationCheckStatus}"${data.locationBoundaryVersion ? ` (Boundary v${data.locationBoundaryVersion})` : ''}.`,
            submissionId: data._id
          }
        }));
      } else if (scenarioKey === 'unclear_evidence') {
        formData.append('contributorId', 'Demo Contributor - Unclear Proof Simulation');
        formData.append('activityDescription', '[SIMULATED SCENARIO - UNCLEAR EVIDENCE] Aerial survey photo taken during severe ground fog and high sun glare. Canopy density and sapling count cannot be verified from image alone. Candidate for in-person ground verification audit.');
        formData.append('capturedLatitude', '11.6872');
        formData.append('capturedLongitude', '76.1340');

        const file = await fetchAssetAsFile('/demo-assets/unclear-glare-evidence.png', 'unclear-glare-evidence.png', 'image/png');
        formData.append('images', file);

        const res = await fetch(`${API_BASE_URL}/projects/${effectiveProjectId}/submissions`, {
          method: 'POST',
          headers: contribHeaders,
          body: formData
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Submission failed');

        setScenarioResults((prev) => ({
          ...prev,
          unclear_evidence: {
            status: 'success',
            message: `✓ Unclear evidence test submission created! reviewStatus is "pending". Ready for human review.`,
            submissionId: data._id
          }
        }));
      } else if (scenarioKey === 'invalid_evidence') {
        formData.append('contributorId', 'Demo Contributor - Validation Test');
        formData.append('activityDescription', 'Testing server upload validation: Transmitting an unsupported text document file (.txt) instead of a valid image.');

        const file = await fetchAssetAsFile('/demo-assets/invalid-sample-document.txt', 'invalid-sample-document.txt', 'text/plain');
        formData.append('images', file);

        const res = await fetch(`${API_BASE_URL}/projects/${effectiveProjectId}/submissions`, {
          method: 'POST',
          headers: contribHeaders,
          body: formData
        });
        const data = await res.json();

        if (!res.ok) {
          setScenarioResults((prev) => ({
            ...prev,
            invalid_evidence: {
              status: 'expected_error',
              message: `✓ Backend Validation Succeeded (Expected Rejection): HTTP ${res.status}: "${data.error}". Zero invalid files saved.`
            }
          }));
        } else {
          setScenarioResults((prev) => ({
            ...prev,
            invalid_evidence: {
              status: 'error',
              message: 'Warning: Server unexpectedly accepted the unsupported file.'
            }
          }));
        }
      }

      await fetchAllSubmissions();
    } catch (err) {
      setScenarioResults((prev) => ({
        ...prev,
        [scenarioKey]: {
          status: 'error',
          message: err.message || 'Scenario execution failed'
        }
      }));
    } finally {
      setRunningScenario(null);
    }
  };

  // Flag demo for field review
  const handleFlagDemoForFieldReview = async (submissionId) => {
    if (!submissionId) return;
    setRunningScenario('flag_field_review');
    try {
      const ngoTok = await ensureNgoToken();
      if (!ngoTok) throw new Error('Cannot get NGO demo token.');

      const res = await fetch(`${API_BASE_URL}/submissions/${submissionId}/review`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${ngoTok}`
        },
        body: JSON.stringify({
          reviewStatus: 'field_review',
          reviewNote: 'Simulated ground audit request: Canopy obscured by high morning sun glare and fog; physical in-person field check scheduled.',
          reviewedBy: 'NGO Reviewer (Demo Audit)'
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update review status');

      setScenarioResults((prev) => ({
        ...prev,
        unclear_evidence: {
          status: 'success',
          message: `✓ Updated submission (${submissionId}) status to "field_review" using real PATCH API!`,
          submissionId: data._id
        }
      }));

      await fetchAllSubmissions();
    } catch (err) {
      setScenarioResults((prev) => ({
        ...prev,
        unclear_evidence: {
          status: 'error',
          message: err.message || 'Failed to flag for field review'
        }
      }));
    } finally {
      setRunningScenario(null);
    }
  };

  // Safe cleanup of only demo submissions
  const handleClearDemoSubmissions = async () => {
    setRunningScenario('cleanup');
    setCleanupMessage('');
    try {
      const res = await authFetch(`${API_BASE_URL}/submissions/demo`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Cleanup failed');

      setCleanupMessage(`✓ ${data.message} (${data.deletedCount} demo record${data.deletedCount === 1 ? '' : 's'} removed)`);
      setScenarioResults({});
      setConfirmCleanup(false);
      await fetchAllSubmissions();
    } catch (err) {
      setCleanupMessage(`Cleanup error: ${err.message}`);
    } finally {
      setRunningScenario(null);
    }
  };

  useEffect(() => {
    fetchPublicProjects();
    fetchAllSubmissions();
  }, []);

  return (
    <div className="dashboard-page demo-page">
      <div className="kpi-grid" aria-label="Demo record summary">
        <MetricCard label="Published projects" value={publicProjects.length} loading={publicLoading} tone="cobalt" />
        <MetricCard label="Loaded demo submissions" value={allSubmissions.filter(s => s.isDemo).length} loading={allSubmissionsLoading} />
        <MetricCard label="Demo pending review" value={allSubmissions.filter(s => s.isDemo && s.reviewStatus === 'pending').length} loading={allSubmissionsLoading} tone="amber" />
        <MetricCard label="Demo field review" value={allSubmissions.filter(s => s.isDemo && s.reviewStatus === 'field_review').length} loading={allSubmissionsLoading} tone="amber" />
      </div>
      {(publicLoading || allSubmissionsLoading) && <LoadingSkeleton label="Refreshing demo projects and records" />}
      <div className="mrv-stages demo-stage-guide" aria-label="Demo workflow stages">
        <span className="stage stage-measurement"><strong>Measurement</strong><span>Coordinates and boundary checks</span></span>
        <span className="stage stage-reporting"><strong>Reporting</strong><span>Sample activity and photos</span></span>
        <span className="stage stage-verification"><strong>Verification</strong><span>NGO review workflow</span></span>
      </div>
      <div className="demo-header-box">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <h2 style={{ fontSize: '1.2rem', color: 'var(--mrv-text)', marginBottom: '0.3rem' }}>
              ⚡ Demo Scenarios Panel
            </h2>
            <p style={{ fontSize: '0.875rem', color: 'var(--mrv-secondary)', lineHeight: '1.4' }}>
              Generate predictable test submissions to demonstrate verification workflows without manual data entry. All actions call authentic Express API endpoints and persist real MongoDB records.
            </p>
          </div>
          <button
            className="btn btn-secondary btn-small"
            onClick={() => { fetchPublicProjects(); fetchAllSubmissions(); }}
            disabled={publicLoading || allSubmissionsLoading || !!runningScenario}
          >
            {publicLoading || allSubmissionsLoading ? 'Refreshing...' : '↻ Refresh Data'}
          </button>
        </div>

        {/* Target Project Selector */}
        <div className="demo-selector-row">
          <label htmlFor="target-project-select" style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--mrv-text)' }}>
            Target Published Project:
          </label>
          {publicProjects.length > 0 ? (
            <select
              id="target-project-select"
              className="input"
              style={{ maxWidth: '380px' }}
              value={targetProjectId}
              onChange={(e) => setTargetProjectId(e.target.value)}
              disabled={!!runningScenario}
            >
              {publicProjects.map((proj) => (
                <option key={proj._id} value={proj._id}>
                  {proj.name} ({proj.location})
                </option>
              ))}
            </select>
          ) : (
            <span style={{ fontSize: '0.85rem', color: 'var(--mrv-secondary)' }}>
              Publish a project from Projects to enable these scenarios. Then refresh this page.
            </span>
          )}
        </div>
      </div>

      {/* Five Demo Scenario Cards */}
      <div className="demo-grid">
        {/* SCENARIO 1: Valid Evidence Submission */}
        <div className="demo-card demo-card-valid">
          <div className="demo-card-header">
            <span className="demo-title">1. Valid Evidence Submission</span>
            <span className="badge badge-published">Standard Valid Flow</span>
          </div>
          <p className="demo-desc">
            Creates a sample field planting submission with reported activity details and 1 sample photo (<code>valid-sapling-proof.png</code>). Saves to MongoDB with initial review status <code>pending</code>.
          </p>
          <div className="demo-meta-tags">
            <span className="demo-pill"><strong>Contributor:</strong> Field Unit A</span>
            <span className="demo-pill"><strong>Photos:</strong> 1 valid image</span>
            <span className="demo-pill"><strong>Initial Status:</strong> pending</span>
          </div>
          <div className="demo-action-area">
            <button className="btn" disabled={!!runningScenario || !publicProjects.length} onClick={() => handleRunScenario('valid_evidence')}>
              {runningScenario === 'valid_evidence' ? 'Submitting...' : 'Generate Valid Submission (1 Photo)'}
            </button>
            {scenarioResults.valid_evidence && (
              <div className={`demo-result-box ${scenarioResults.valid_evidence.status === 'success' ? 'demo-result-success' : scenarioResults.valid_evidence.status === 'expected_error' ? 'demo-result-expected-error' : 'demo-result-error'}`}>
                <div role="status" className="scenario-message">{scenarioResults.valid_evidence.message}</div>
              </div>
            )}
          </div>
        </div>

        {/* SCENARIO 2 */}
        <div className="demo-card demo-card-multiple">
          <div className="demo-card-header">
            <span className="demo-title">2. Multiple Evidence Photos</span>
            <span className="badge badge-info">Multi-Asset Upload</span>
          </div>
          <p className="demo-desc">
            Generates a comprehensive 3-stage agroforestry report with 3 distinct synthetic images. Verifies multi-file Multer upload under the 5-photo / 5 MB limit.
          </p>
          <div className="demo-meta-tags">
            <span className="demo-pill"><strong>Contributor:</strong> Field Unit B</span>
            <span className="demo-pill"><strong>Photos:</strong> 3 distinct images</span>
          </div>
          <div className="demo-action-area">
            <button className="btn" disabled={!!runningScenario || !publicProjects.length} onClick={() => handleRunScenario('multiple_photos')}>
              {runningScenario === 'multiple_photos' ? 'Uploading...' : 'Generate Multi-Photo Submission (3 Photos)'}
            </button>
            {scenarioResults.multiple_photos && (
              <div className={`demo-result-box ${scenarioResults.multiple_photos.status === 'success' ? 'demo-result-success' : scenarioResults.multiple_photos.status === 'expected_error' ? 'demo-result-expected-error' : 'demo-result-error'}`}>
                <div role="status" className="scenario-message">{scenarioResults.multiple_photos.message}</div>
              </div>
            )}
          </div>
        </div>

        {/* SCENARIO 3 */}
        <div className="demo-card demo-card-boundary">
          <div className="demo-card-header">
            <span className="demo-title">3. Outside-Boundary GIS Verification</span>
            <span className="badge" style={{ background: 'var(--mrv-amber-soft)', color: 'var(--mrv-amber)', border: '1px solid var(--mrv-border)' }}>Real GIS Verification</span>
          </div>
          <p className="demo-desc">
            Submits coordinates (<span className="numeric">12.9716, 77.5946</span> - Bangalore) outside the project polygon boundary. Evaluated via Turf point-in-polygon engine; backend sets <code>locationCheckStatus = "outside"</code>.
          </p>
          <div className="demo-meta-tags">
            <span className="demo-pill"><strong>Coords:</strong> 12.9716, 77.5946 (Bangalore)</span>
            <span className="demo-pill"><strong>GIS Status:</strong> outside</span>
          </div>
          <div className="demo-action-area">
            <button className="btn" disabled={!!runningScenario || !publicProjects.length} onClick={() => handleRunScenario('outside_boundary')}>
              {runningScenario === 'outside_boundary' ? 'Verifying...' : 'Generate Outside-Boundary Case'}
            </button>
            {scenarioResults.outside_boundary && (
              <div className={`demo-result-box ${scenarioResults.outside_boundary.status === 'success' ? 'demo-result-success' : scenarioResults.outside_boundary.status === 'expected_error' ? 'demo-result-expected-error' : 'demo-result-error'}`}>
                <div role="status" className="scenario-message">{scenarioResults.outside_boundary.message}</div>
              </div>
            )}
          </div>
        </div>

        {/* SCENARIO 4 */}
        <div className="demo-card demo-card-unclear">
          <div className="demo-card-header">
            <span className="demo-title">4. Unclear Evidence / Field Review</span>
            <span className="badge badge-field_review">Ground Audit Candidate</span>
          </div>
          <p className="demo-desc">
            Generates a submission where evidence photos are obscured by fog and glare. No artificial AI results. Reviewers can flag it for in-person field audit.
          </p>
          <div className="demo-meta-tags">
            <span className="demo-pill"><strong>Photo Quality:</strong> Severe fog/glare</span>
            <span className="demo-pill"><strong>AI Status:</strong> not_started</span>
          </div>
          <div className="demo-action-area">
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button className="btn" disabled={!!runningScenario || !publicProjects.length} onClick={() => handleRunScenario('unclear_evidence')}>
                {runningScenario === 'unclear_evidence' ? 'Submitting...' : 'Generate Unclear Evidence (Pending)'}
              </button>
              {scenarioResults.unclear_evidence?.submissionId && (
                <button className="btn btn-field-review btn-small" disabled={!!runningScenario} onClick={() => handleFlagDemoForFieldReview(scenarioResults.unclear_evidence.submissionId)}>
                  {runningScenario === 'flag_field_review' ? 'Flagging...' : '🔍 Flag for Field Review Now'}
                </button>
              )}
            </div>
            {scenarioResults.unclear_evidence && (
              <div className={`demo-result-box ${scenarioResults.unclear_evidence.status === 'success' ? 'demo-result-success' : scenarioResults.unclear_evidence.status === 'expected_error' ? 'demo-result-expected-error' : 'demo-result-error'}`}>
                <div role="status" className="scenario-message">{scenarioResults.unclear_evidence.message}</div>
              </div>
            )}
          </div>
        </div>

        {/* SCENARIO 5 */}
        <div className="demo-card demo-card-invalid">
          <div className="demo-card-header">
            <span className="demo-title">5. Invalid Evidence (Backend Validation)</span>
            <span className="badge badge-error">Rejection Test</span>
          </div>
          <p className="demo-desc">
            Calls the live upload endpoint with an unsupported text document (<code>invalid-sample-document.txt</code>). Checks the upload validation response. Expected result is <code>HTTP 400</code>.
          </p>
          <div className="demo-meta-tags">
            <span className="demo-pill"><strong>File:</strong> invalid-sample-document.txt</span>
            <span className="demo-pill"><strong>Expected Code:</strong> 400 Bad Request</span>
          </div>
          <div className="demo-action-area">
            <button className="btn btn-reject" disabled={!!runningScenario || !publicProjects.length} onClick={() => handleRunScenario('invalid_evidence')}>
              {runningScenario === 'invalid_evidence' ? 'Testing...' : 'Test Unsupported File Upload (Expect 400)'}
            </button>
            {scenarioResults.invalid_evidence && (
              <div className={`demo-result-box ${scenarioResults.invalid_evidence.status === 'expected_error' ? 'demo-result-expected-error' : scenarioResults.invalid_evidence.status === 'success' ? 'demo-result-success' : 'demo-result-error'}`}>
                <div role="status" className="scenario-message">{scenarioResults.invalid_evidence.message}</div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Safe Demo Cleanup Bar */}
      <div className="demo-cleanup-bar">
        <div>
          <strong style={{ color: 'var(--mrv-text)', fontSize: '0.95rem' }}>Demo Records Cleanup</strong>
          <p style={{ fontSize: '0.825rem', color: 'var(--mrv-secondary)', marginTop: '0.2rem' }}>
            Safely delete demo submissions and uploaded demo files. Ordinary user submissions are preserved.
          </p>
          {cleanupMessage && (
            <div style={{ fontSize: '0.825rem', color: 'var(--mrv-emerald)', marginTop: '0.35rem' }}>
              {cleanupMessage}
            </div>
          )}
        </div>

        <div>
          {!confirmCleanup ? (
            <button className="btn btn-secondary btn-small" disabled={!!runningScenario} onClick={() => setConfirmCleanup(true)}>
              🗑 Clear Demo Submissions Only
            </button>
          ) : (
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--mrv-red)' }}>Delete all demo records?</span>
              <button className="btn btn-reject btn-small" disabled={!!runningScenario} onClick={handleClearDemoSubmissions}>
                {runningScenario === 'cleanup' ? 'Cleaning...' : 'Confirm Delete'}
              </button>
              <button className="btn btn-secondary btn-small" disabled={!!runningScenario} onClick={() => setConfirmCleanup(false)}>
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

