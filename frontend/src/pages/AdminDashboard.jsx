import { RecordsTable, GeospatialSummary } from '../components/MrvRecords.jsx';
import React, { useState, useEffect } from 'react';
import { LoadingSkeleton, MetricCard } from '../components/DashboardShell.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export default function AdminDashboard() {
  const { authFetch } = useAuth();

  // Admin Projects State (all projects)
  const [adminProjects, setAdminProjects] = useState([]);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminError, setAdminError] = useState('');

  // Admin Project Creation Form State
  const [adminForm, setAdminForm] = useState({
    name: '',
    description: '',
    location: '',
    latitude: '',
    longitude: '',
    eligibilityRules: '',
    requiredEvidence: '',
    boundaryJson: ''
  });
  const [adminSubmitting, setAdminSubmitting] = useState(false);
  const [adminFormError, setAdminFormError] = useState('');
  const [adminFormSuccess, setAdminFormSuccess] = useState('');

  // Health State
  const [healthStatus, setHealthStatus] = useState('idle');
  const [healthDetails, setHealthDetails] = useState(null);

  // Fetch health
  const checkHealth = async () => {
    setHealthStatus('loading');
    try {
      const res = await fetch(`${API_BASE_URL}/health`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setHealthDetails(data);
      setHealthStatus('connected');
    } catch {
      setHealthStatus('error');
    }
  };

  // Fetch all admin projects (drafts + published + closed)
  const fetchAdminProjects = async () => {
    setAdminLoading(true);
    setAdminError('');
    try {
      const res = await authFetch(`${API_BASE_URL}/projects`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load projects');
      setAdminProjects(Array.isArray(data) ? data : []);
    } catch (err) {
      setAdminError(err.message || 'Failed to load projects');
    } finally {
      setAdminLoading(false);
    }
  };

  // Admin Project Creation
  const handleCreateProject = async (statusToSet) => {
    setAdminFormError('');
    setAdminFormSuccess('');

    if (!adminForm.name.trim()) {
      setAdminFormError('Project name is required.');
      return;
    }
    if (!adminForm.location.trim()) {
      setAdminFormError('Project location is required.');
      return;
    }

    let parsedBoundary = undefined;
    if (adminForm.boundaryJson && adminForm.boundaryJson.trim()) {
      try {
        parsedBoundary = JSON.parse(adminForm.boundaryJson.trim());
      } catch (err) {
        setAdminFormError(`Invalid JSON in project boundary: ${err.message}`);
        return;
      }
    }

    setAdminSubmitting(true);
    try {
      const payload = {
        name: adminForm.name.trim(),
        description: adminForm.description.trim(),
        location: adminForm.location.trim(),
        latitude: adminForm.latitude !== '' ? Number(adminForm.latitude) : null,
        longitude: adminForm.longitude !== '' ? Number(adminForm.longitude) : null,
        status: statusToSet,
        eligibilityRules: adminForm.eligibilityRules,
        requiredEvidence: adminForm.requiredEvidence,
        boundary: parsedBoundary
      };

      const res = await authFetch(`${API_BASE_URL}/projects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create project');

      setAdminFormSuccess(`Project "${data.name}" created as ${data.status}.`);
      setAdminForm({
        name: '',
        description: '',
        location: '',
        latitude: '',
        longitude: '',
        eligibilityRules: '',
        requiredEvidence: '',
        boundaryJson: ''
      });

      await fetchAdminProjects();
    } catch (err) {
      setAdminFormError(err.message || 'Error creating project');
    } finally {
      setAdminSubmitting(false);
    }
  };

  // Admin Publishing a Draft Project
  const handlePublishProject = async (projectId) => {
    try {
      const res = await authFetch(`${API_BASE_URL}/projects/${projectId}/publish`, {
        method: 'PATCH'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to publish project');
      await fetchAdminProjects();
    } catch (err) {
      alert(`Publishing failed: ${err.message}`);
    }
  };

  // Close a project
  const handleCloseProject = async (projectId) => {
    try {
      const res = await authFetch(`${API_BASE_URL}/projects/${projectId}/close`, {
        method: 'PATCH'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to close project');
      await fetchAdminProjects();
    } catch (err) {
      alert(`Closing failed: ${err.message}`);
    }
  };

  useEffect(() => {
    checkHealth();
    fetchAdminProjects();
  }, []);

  return (
    <div className="dashboard-page">
      <div className="kpi-grid" aria-label="Loaded record summary"><MetricCard label="Total projects" value={adminProjects.length} tone="neutral" loading={adminLoading} /><MetricCard label="Published" value={adminProjects.filter(record => record.status === 'published').length} tone="emerald" loading={adminLoading} /><MetricCard label="Drafts" value={adminProjects.filter(record => record.status === 'draft').length} tone="amber" loading={adminLoading} /><MetricCard label="Closed" value={adminProjects.filter(record => record.status === 'closed').length} tone="neutral" loading={adminLoading} /></div>
      {/* Backend & DB Health Bar */}
      <section className="status-section">
        <div className="status-row">
          <span className="status-label">API & Database Connection:</span>
          {healthStatus === 'loading' && <span className="badge badge-loading">Connecting...</span>}
          {healthStatus === 'connected' && (
            <span className="badge badge-connected">
              ● Connected {healthDetails?.database ? `(DB: ${healthDetails.database})` : ''}
            </span>
          )}
          {healthStatus === 'error' && <span className="badge badge-error">● Error</span>}
        </div>
      </section>

      <div className="info-note" style={{ marginBottom: '1.5rem' }}>
        <strong>Admin Dashboard:</strong> Project folder creation, status management, and publishing controls.
      </div>

      {/* Admin Project Creation Form */}
      <section className="section-box">
        <div className="section-header">
          <h2 className="section-title">Create a project</h2>
        </div>

        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault();
            handleCreateProject('draft');
          }}
         aria-busy={adminSubmitting}>
          <fieldset className="report-section"><legend>Project details</legend><div className="form-group">
            <label className="label" htmlFor="admin-name">
              Project Name <span className="required">*</span>
            </label>
            <input
              id="admin-name"
              type="text"
              className="input"
              placeholder="e.g. Western Ghats Agroforestry Pilot"
              value={adminForm.name}
              onChange={(e) => setAdminForm({ ...adminForm, name: e.target.value })}
              disabled={adminSubmitting}
            />
          </div>

          <div className="form-group">
            <label className="label" htmlFor="admin-desc">Description</label>
            <textarea
              id="admin-desc"
              className="textarea"
              placeholder="Comprehensive project objectives and land restoration targets..."
              value={adminForm.description}
              onChange={(e) => setAdminForm({ ...adminForm, description: e.target.value })}
              disabled={adminSubmitting}
            />
          </div>

          <div className="form-group">
            <label className="label" htmlFor="admin-loc">
              Location <span className="required">*</span>
            </label>
            <input
              id="admin-loc"
              type="text"
              className="input"
              placeholder="e.g. Wayanad, Kerala, India"
              value={adminForm.location}
              onChange={(e) => setAdminForm({ ...adminForm, location: e.target.value })}
              disabled={adminSubmitting}
            />
          </div></fieldset>

          <fieldset className="report-section"><legend>Reference coordinates</legend><div className="form-row">
            <div className="form-group">
              <label className="label" htmlFor="admin-lat">Latitude (-90 to 90)</label>
              <input
                id="admin-lat"
                type="number"
                step="any"
                className="input"
                placeholder="e.g. 11.6854"
                value={adminForm.latitude}
                onChange={(e) => setAdminForm({ ...adminForm, latitude: e.target.value })}
                disabled={adminSubmitting}
              />
            </div>
            <div className="form-group">
              <label className="label" htmlFor="admin-lng">Longitude (-180 to 180)</label>
              <input
                id="admin-lng"
                type="number"
                step="any"
                className="input"
                placeholder="e.g. 76.1320"
                value={adminForm.longitude}
                onChange={(e) => setAdminForm({ ...adminForm, longitude: e.target.value })}
                disabled={adminSubmitting}
              />
            </div>
          </div></fieldset>

          <fieldset className="report-section"><legend>Reporting requirements</legend><div className="form-group">
            <label className="label" htmlFor="admin-eligibility">
              Eligibility Requirements (One per line)
            </label>
            <textarea
              id="admin-eligibility"
              className="textarea"
              placeholder={"e.g.\nLand title or tenure agreement verified\nNative canopy tree planting only"}
              value={adminForm.eligibilityRules}
              onChange={(e) => setAdminForm({ ...adminForm, eligibilityRules: e.target.value })}
              disabled={adminSubmitting}
            />
          </div>

          <div className="form-group">
            <label className="label" htmlFor="admin-evidence">
              Required Evidence Types (One per line)
            </label>
            <textarea
              id="admin-evidence"
              className="textarea"
              placeholder={"e.g.\nGeotagged plantation photos\nSapling purchase and planting receipt"}
              value={adminForm.requiredEvidence}
              onChange={(e) => setAdminForm({ ...adminForm, requiredEvidence: e.target.value })}
              disabled={adminSubmitting}
            />
          </div></fieldset>

          <fieldset className="report-section"><legend>Boundary geometry</legend><div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <label className="label" htmlFor="admin-boundary" style={{ marginBottom: 0 }}>
                Project Boundary (GeoJSON Polygon, coordinates [longitude, latitude])
              </label>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}
                  onClick={() => {
                    const sample = {
                      type: 'Polygon',
                      coordinates: [
                        [
                          [76.1200, 11.6700],
                          [76.1500, 11.6700],
                          [76.1500, 11.7000],
                          [76.1200, 11.7000],
                          [76.1200, 11.6700]
                        ]
                      ]
                    };
                    setAdminForm({
                      ...adminForm,
                      latitude: '11.6854',
                      longitude: '76.1320',
                      boundaryJson: JSON.stringify(sample, null, 2)
                    });
                  }}
                  disabled={adminSubmitting}
                >
                  ⚡ Load Sample Wayanad Polygon
                </button>
                {adminForm.boundaryJson && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-small"
                    style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}
                    onClick={() => setAdminForm({ ...adminForm, boundaryJson: '' })}
                    disabled={adminSubmitting}
                  >
                    ✕ Clear
                  </button>
                )}
              </div>
            </div>
            <textarea
              id="admin-boundary"
              className="textarea"
              rows={5}
              style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}
              placeholder={'{\n  "type": "Polygon",\n  "coordinates": [\n    [[76.12, 11.67], [76.15, 11.67], [76.15, 11.70], [76.12, 11.70], [76.12, 11.67]]\n  ]\n}'}
              value={adminForm.boundaryJson}
              onChange={(e) => setAdminForm({ ...adminForm, boundaryJson: e.target.value })}
              disabled={adminSubmitting}
            />
            <div style={{ fontSize: '0.75rem', color: 'var(--mrv-secondary)', marginTop: '0.25rem' }}>
              Note: GeoJSON positions require <code>[longitude, latitude]</code> format. The first and last coordinate pair must match to close the linear ring.
            </div>
          </div></fieldset>

          {adminFormError && (
            <div role="alert" className="alert-message alert-error">{adminFormError}</div>
          )}
          {adminFormSuccess && (
            <div role="status" className="alert-message alert-success">{adminFormSuccess}</div>
          )}

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={adminSubmitting}
              onClick={() => handleCreateProject('draft')}
            >
              {adminSubmitting ? 'Saving...' : 'Save as Draft'}
            </button>
            <button
              type="button"
              className="btn"
              disabled={adminSubmitting}
              onClick={() => handleCreateProject('published')}
            >
              {adminSubmitting ? 'Saving...' : 'Publish Project'}
            </button>
          </div>
        </form>
      </section>

      {/* All Projects Management (Admin View) */}
      <section className="section-box">
        <div className="section-header">
          <h2 className="section-title">
            Project registry (<span className="numeric">{adminProjects.length}</span>)
          </h2>
          <button
            className="btn btn-secondary btn-small"
            onClick={fetchAdminProjects}
            disabled={adminLoading}
          >
            {adminLoading ? 'Refreshing...' : 'Refresh List'}
          </button>
        </div>

        {adminLoading && (
          <LoadingSkeleton label="Loading all projects" />
        )}

        {adminError && (
          <div role="alert" className="alert-message alert-error">{adminError}</div>
        )}

        {!adminLoading && !adminError && adminProjects.length === 0 && (
          <div className="state-message">No projects yet. Create your first restoration project using the form above.</div>
        )}

        {!adminLoading && !adminError && adminProjects.length > 0 && (
          <div className="record-collection"><RecordsTable records={adminProjects} kind="project" label="Project register" /><div className="projects-list">
            {adminProjects.map((proj) => (
              <div key={proj._id} className="project-card">
                <div className="project-top">
                  <div>
                    <h3 className="project-name">{proj.name}</h3>
                    <div style={{ fontSize: '0.875rem', color: 'var(--mrv-secondary)', marginTop: '0.2rem' }}>
                      📍 {proj.location}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span className={`badge badge-${proj.status || 'draft'}`}>
                      ● {proj.status || 'draft'}
                    </span>
                    {proj.status === 'draft' && (
                      <button
                        className="btn btn-small"
                        onClick={() => handlePublishProject(proj._id)}
                      >
                        Publish Now
                      </button>
                    )}
                    {(proj.status === 'draft' || proj.status === 'published') && (
                      <button
                        className="btn btn-secondary btn-small"
                        onClick={() => handleCloseProject(proj._id)}
                      >
                        Close
                      </button>
                    )}
                  </div>
                </div>

                <GeospatialSummary project={proj} />
                {proj.description && (
                  <p className="project-desc">{proj.description}</p>
                )}

                <div className="project-meta">
                  <span className="meta-item">
                    <strong>Rules:</strong> {proj.eligibilityRules?.length || 0}
                  </span>
                  <span className="meta-item">
                    <strong>Evidence Types:</strong> {proj.requiredEvidence?.length || 0}
                  </span>
                  <span className="meta-item">
                    <strong>Boundary:</strong> {proj.boundary?.coordinates ? `✓ GeoJSON Polygon (v${proj.boundaryVersion || 1})` : '— None'}
                  </span>
                  <span className="meta-item">
                    <strong>Created:</strong> <span className="numeric">{new Date(proj.createdAt).toLocaleDateString()}</span>
                  </span>
                  <span className="meta-item">
                    <strong>ID:</strong> <span className="numeric">{proj._id}</span>
                  </span>
                </div>
              </div>
            ))}
          </div></div>
        )}
      </section>
    </div>
  );
}

