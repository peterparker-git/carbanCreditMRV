import { RecordsTable, GeospatialSummary } from '../components/MrvRecords.jsx';
import React, { useState, useEffect } from 'react';
import { LoadingSkeleton, MetricCard } from '../components/DashboardShell.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export default function ContributorDashboard() {
  const { authFetch, user } = useAuth();

  // Public / Contributor Projects State (published only)
  const [publicProjects, setPublicProjects] = useState([]);
  const [publicLoading, setPublicLoading] = useState(false);
  const [publicError, setPublicError] = useState('');

  // Selected Project for Submission flow
  const [selectedProject, setSelectedProject] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [submissionsLoading, setSubmissionsLoading] = useState(false);
  const [submissionsError, setSubmissionsError] = useState('');

  // Submission Form State
  const [subForm, setSubForm] = useState({
    activityDescription: '',
    capturedLatitude: '',
    capturedLongitude: ''
  });
  const [selectedImages, setSelectedImages] = useState([]);
  const [submittingEvidence, setSubmittingEvidence] = useState(false);
  const [subFormError, setSubFormError] = useState('');
  const [subFormSuccess, setSubFormSuccess] = useState('');

  // Fetch public published projects
  const fetchPublicProjects = async () => {
    setPublicLoading(true);
    setPublicError('');
    try {
      const res = await authFetch(`${API_BASE_URL}/projects?status=published`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load published projects');
      setPublicProjects(Array.isArray(data) ? data : []);
    } catch (err) {
      setPublicError(err.message || 'Failed to load published projects');
    } finally {
      setPublicLoading(false);
    }
  };

  // Fetch submissions for a specific project
  const fetchSubmissions = async (projectId) => {
    setSubmissionsLoading(true);
    setSubmissionsError('');
    try {
      const res = await authFetch(`${API_BASE_URL}/projects/${projectId}/submissions`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load submissions');
      setSubmissions(Array.isArray(data) ? data : []);
    } catch (err) {
      setSubmissionsError(err.message || 'Failed to load submissions');
    } finally {
      setSubmissionsLoading(false);
    }
  };

  // Open project detail view
  const handleSelectProject = (project) => {
    setSelectedProject(project);
    setSubFormError('');
    setSubFormSuccess('');
    selectedImages.forEach((img) => URL.revokeObjectURL(img.previewUrl));
    setSelectedImages([]);
    fetchSubmissions(project._id);
  };

  // Handle image file selection
  const handleImageSelect = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    setSubFormError('');
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    const newSelected = [...selectedImages];

    for (const file of files) {
      if (newSelected.length >= 5) {
        setSubFormError('Maximum of 5 images allowed per submission.');
        break;
      }
      if (!allowedTypes.includes(file.type)) {
        setSubFormError(`Unsupported file type: "${file.name}". Only JPEG, PNG, and WebP images are allowed.`);
        continue;
      }
      if (file.size > 5 * 1024 * 1024) {
        setSubFormError(`File "${file.name}" exceeds the 5 MB limit.`);
        continue;
      }
      if (!newSelected.some((item) => item.file.name === file.name && item.file.size === file.size)) {
        newSelected.push({
          id: `${file.name}-${Date.now()}-${Math.random()}`,
          file,
          previewUrl: URL.createObjectURL(file)
        });
      }
    }

    setSelectedImages(newSelected);
    e.target.value = '';
  };

  // Remove a selected image
  const handleRemoveImage = (idToRemove) => {
    setSelectedImages((prev) => {
      const itemToRemove = prev.find((item) => item.id === idToRemove);
      if (itemToRemove) URL.revokeObjectURL(itemToRemove.previewUrl);
      return prev.filter((item) => item.id !== idToRemove);
    });
  };

  // Submit contributor evidence
  const handleSubmitEvidence = async (e) => {
    e.preventDefault();
    setSubFormError('');
    setSubFormSuccess('');

    if (!subForm.activityDescription.trim()) {
      setSubFormError('Activity description is required.');
      return;
    }

    if (subForm.activityDescription.trim().length < 5) {
      setSubFormError('Activity description must be at least 5 characters long.');
      return;
    }

    if (subForm.capturedLatitude === '' || subForm.capturedLongitude === '') {
      setSubFormError('Captured latitude and longitude coordinates are required for location verification.');
      return;
    }

    setSubmittingEvidence(true);
    try {
      const formData = new FormData();
      formData.append('contributorId', user.name);
      formData.append('activityDescription', subForm.activityDescription.trim());
      if (subForm.capturedLatitude !== '') {
        formData.append('capturedLatitude', subForm.capturedLatitude);
      }
      if (subForm.capturedLongitude !== '') {
        formData.append('capturedLongitude', subForm.capturedLongitude);
      }

      selectedImages.forEach((imgItem) => {
        formData.append('images', imgItem.file);
      });

      const res = await authFetch(`${API_BASE_URL}/projects/${selectedProject._id}/submissions`, {
        method: 'POST',
        body: formData
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Submission failed');

      setSubFormSuccess(
        `Evidence record submitted successfully! (${data.evidenceFiles?.length || 0} photo${data.evidenceFiles?.length === 1 ? '' : 's'} attached)`
      );
      setSubForm({
        activityDescription: '',
        capturedLatitude: '',
        capturedLongitude: ''
      });

      selectedImages.forEach((img) => URL.revokeObjectURL(img.previewUrl));
      setSelectedImages([]);
      await fetchSubmissions(selectedProject._id);
    } catch (err) {
      setSubFormError(err.message || 'Error submitting evidence');
    } finally {
      setSubmittingEvidence(false);
    }
  };

  useEffect(() => {
    fetchPublicProjects();
  }, []);

  return (
    <div className="dashboard-page contributor-page">
      <div className="kpi-grid" aria-label="Contribution summary">
        <MetricCard label="Published projects" value={publicProjects.length} loading={publicLoading} tone="cobalt" />
        <MetricCard label="Selected-project submissions" value={selectedProject ? submissions.length : '—'} loading={submissionsLoading} />
        <MetricCard label="Selected-project pending" value={selectedProject ? submissions.filter(s => s.reviewStatus === 'pending').length : '—'} loading={submissionsLoading} tone="amber" />
        <MetricCard label="Selected-project approved" value={selectedProject ? submissions.filter(s => s.reviewStatus === 'approved').length : '—'} loading={submissionsLoading} tone="emerald" />
      </div>
      {!selectedProject && <p className="scope-hint">Select a project to see its submission counts.</p>}
      {selectedProject ? (
        // Selected Project Detail & Submission Flow
        <div className="detail-view">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <button
              className="btn btn-secondary btn-small"
              onClick={() => {
                selectedImages.forEach((img) => URL.revokeObjectURL(img.previewUrl));
                setSelectedImages([]);
                setSelectedProject(null);
              }}
            >
              &larr; Back to Published Projects
            </button>
            <span className="badge badge-published">● Published Project</span>
          </div>

          <h2 style={{ fontSize: '1.3rem', color: 'var(--mrv-text)', marginBottom: '0.4rem' }}>
            {selectedProject.name}
          </h2>
          <div style={{ fontSize: '0.9rem', color: 'var(--mrv-secondary)', marginBottom: '1rem' }}>
            📍 {selectedProject.location}{' '}
            {selectedProject.latitude !== null && selectedProject.longitude !== null && (
              <span className="numeric">({selectedProject.latitude}, {selectedProject.longitude})</span>
            )}
          </div>

          {selectedProject.description && (
            <p style={{ fontSize: '0.95rem', color: 'var(--mrv-secondary)', marginBottom: '1.25rem', lineHeight: '1.5' }}>
              {selectedProject.description}
            </p>
          )}

          <GeospatialSummary project={selectedProject} />
          {/* Boundary Status */}
          <div className="info-note numeric" style={{ marginBottom: '1.25rem' }}>
            <strong>Boundary Status:</strong>{' '}
            {selectedProject.boundary?.coordinates
              ? `GeoJSON Polygon defined (v${selectedProject.boundaryVersion || 1})`
              : `No boundary polygon configured (v${selectedProject.boundaryVersion || 1})`}
          </div>

          {/* Eligibility Rules */}
          <div className="req-section" style={{ marginBottom: '1rem' }}>
            <span className="req-label">Eligibility Requirements:</span>
            {selectedProject.eligibilityRules?.length > 0 ? (
              <div className="tag-list">
                {selectedProject.eligibilityRules.map((rule, idx) => (
                  <span key={idx} className="tag-item">✓ {rule}</span>
                ))}
              </div>
            ) : (
              <span style={{ fontSize: '0.85rem', color: 'var(--mrv-secondary)' }}>None specified</span>
            )}
          </div>

          {/* Required Evidence */}
          <div className="req-section" style={{ marginBottom: '1.5rem' }}>
            <span className="req-label">Required Evidence Types:</span>
            {selectedProject.requiredEvidence?.length > 0 ? (
              <div className="tag-list">
                {selectedProject.requiredEvidence.map((ev, idx) => (
                  <span key={idx} className="tag-item">📎 {ev}</span>
                ))}
              </div>
            ) : (
              <span style={{ fontSize: '0.85rem', color: 'var(--mrv-secondary)' }}>None specified</span>
            )}
          </div>

          <hr style={{ borderColor: 'var(--card-border)', margin: '1.5rem 0' }} />

          {/* Contributor Submission Form */}
          <h3 style={{ fontSize: '1.1rem', color: 'var(--mrv-text)', marginBottom: '0.75rem' }}>
            Submit Activity Evidence
          </h3>

          <p className="info-note" style={{ marginBottom: '1rem' }}>
            Upload evidence photos (JPEG, PNG, WebP up to 5 MB each, max 5 images). Submissions are recorded and queued for NGO review.
          </p>

          <form className="form" onSubmit={handleSubmitEvidence} aria-busy={submittingEvidence}>
            <fieldset className="report-section"><legend>Activity report</legend><div className="form-group">
              <label className="label" htmlFor="activityDescription">
                Activity Description <span className="required">*</span>
              </label>
              <textarea
                id="activityDescription"
                className="textarea"
                placeholder="Describe restoration activity, saplings planted, conservation actions, etc..."
                value={subForm.activityDescription}
                onChange={(e) => setSubForm({ ...subForm, activityDescription: e.target.value })}
                disabled={submittingEvidence}
              />
            </div></fieldset>

            <fieldset className="report-section"><legend>Captured coordinates</legend><div className="form-row">
              <div className="form-group">
                <label className="label" htmlFor="capturedLatitude">
                  Captured Latitude (-90 to 90) <span className="required">*</span>
                </label>
                <input
                  id="capturedLatitude"
                  type="number"
                  step="any"
                  className="input"
                  placeholder="e.g. 11.4102"
                  value={subForm.capturedLatitude}
                  onChange={(e) => setSubForm({ ...subForm, capturedLatitude: e.target.value })}
                  disabled={submittingEvidence}
                  required
                />
              </div>

              <div className="form-group">
                <label className="label" htmlFor="capturedLongitude">
                  Captured Longitude (-180 to 180) <span className="required">*</span>
                </label>
                <input
                  id="capturedLongitude"
                  type="number"
                  step="any"
                  className="input"
                  placeholder="e.g. 76.6950"
                  value={subForm.capturedLongitude}
                  onChange={(e) => setSubForm({ ...subForm, capturedLongitude: e.target.value })}
                  disabled={submittingEvidence}
                  required
                />
              </div>
            </div></fieldset>

            {/* Image Upload Input & Previews */}
            <fieldset className="report-section"><legend>Evidence attachments</legend><div className="form-group">
              <label className="label" htmlFor="evidenceImagesInput">
                Attach Evidence Photos (Max 5 images, up to 5 MB each)
              </label>
              <div className="file-upload-box">
                <input
                  id="evidenceImagesInput"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={handleImageSelect}
                  className="file-input"
                  disabled={submittingEvidence || selectedImages.length >= 5}
                />
                <div style={{ fontSize: '0.8rem', color: 'var(--mrv-secondary)' }}>
                  Supported formats: JPEG, PNG, WebP. Selected: {selectedImages.length}/5
                </div>

                {selectedImages.length > 0 && (
                  <div className="preview-grid">
                    {selectedImages.map((imgItem) => (
                      <div key={imgItem.id} className="preview-card">
                        <img src={imgItem.previewUrl} alt={imgItem.file.name} className="preview-img" />
                        <button
                          type="button"
                          className="preview-remove-btn"
                          onClick={() => handleRemoveImage(imgItem.id)}
                          title="Remove image"
                        >
                          ✕
                        </button>
                        <div className="preview-info">
                          <span className="preview-name" title={imgItem.file.name}>
                            {imgItem.file.name}
                          </span>
                          <span>{(imgItem.file.size / 1024).toFixed(0)} KB</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div></fieldset>

            {subFormError && (
              <div role="alert" className="alert-message alert-error">{subFormError}</div>
            )}

            {subFormSuccess && (
              <div role="status" className="alert-message alert-success">{subFormSuccess}</div>
            )}

            <div>
              <button
                type="submit"
                className="btn"
                disabled={submittingEvidence}
              >
                {submittingEvidence ? 'Submitting Record...' : 'Submit Evidence Record'}
              </button>
            </div>
          </form>

          <hr style={{ borderColor: 'var(--card-border)', margin: '1.5rem 0' }} />

          {/* Submissions on this project */}
          <h3 style={{ fontSize: '1.1rem', color: 'var(--mrv-text)', marginBottom: '0.75rem' }}>
            Existing Submissions for this Project ({submissions.length})
          </h3>

          {submissionsLoading && (
            <LoadingSkeleton label="Loading project submissions" />
          )}

          {submissionsError && (
            <div role="alert" className="alert-message alert-error">{submissionsError}</div>
          )}

          {!submissionsLoading && !submissionsError && submissions.length === 0 && (
            <div className="state-message">
              No submissions recorded for this project yet. Use the form above to submit your first report.
            </div>
          )}

          {!submissionsLoading && !submissionsError && submissions.length > 0 && (
            <div className="record-collection"><RecordsTable records={submissions} projectName={selectedProject.name} label="Selected-project submission register" />
              {submissions.map((sub) => (
                <div key={sub._id} className="submission-item">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <span style={{ fontWeight: 600, color: 'var(--mrv-text)', fontSize: '0.95rem' }}>
                      {sub.contributorId ? `👤 ${sub.contributorId}` : '👤 Anonymous Contributor'}
                    </span>
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      {sub.isDemo && (
                        <span className="badge badge-demo">
                          Demo: {sub.demoScenarioId ? sub.demoScenarioId.replace('_', ' ') : 'Test'}
                        </span>
                      )}
                      {sub.demoScenarioId === 'outside_boundary' && (
                        <span className="badge badge-simulated" title="Simulated boundary scenario">
                          ⚠ Simulated Boundary Case
                        </span>
                      )}
                      <span className={`badge badge-${sub.reviewStatus || 'pending'}`}>
                        Review: {sub.reviewStatus || 'pending'}
                      </span>
                      <span className="badge badge-info">AI: {sub.aiStatus}</span>
                      {sub.locationCheckStatus === 'inside' ? (
                        <span className="badge badge-published" title="Verified inside project boundary polygon">
                          ✓ Inside Boundary
                        </span>
                      ) : sub.locationCheckStatus === 'outside' ? (
                        <span className="badge" style={{ background: 'var(--mrv-amber-soft)', color: 'var(--mrv-amber)', border: '1px solid var(--mrv-border)' }} title="Coordinates fall outside project boundary polygon">
                          ⚠ Outside Boundary
                        </span>
                      ) : (
                        <span className="badge badge-idle" title="Location point-in-polygon verification not checked">
                          — Loc: {sub.locationCheckStatus || 'not_checked'}
                        </span>
                      )}
                    </div>
                  </div>

                  <p style={{ fontSize: '0.9rem', color: 'var(--mrv-secondary)', lineHeight: '1.4' }}>
                    {sub.activityDescription}
                  </p>

                  <div className="mrv-stages" aria-label="MRV stages">
                    <span className="stage stage-measurement"><strong>Measurement</strong><span>{sub.locationCheckStatus || 'not_checked'}</span></span>
                    <span className="stage stage-reporting"><strong>Reporting</strong><span>Submitted</span></span>
                    <span className={`stage stage-${sub.reviewStatus || 'pending'}`}><strong>Verification</strong><span>{sub.reviewStatus || 'pending'}</span></span>
                  </div>
                  {/* Review History Notes */}
                  {sub.reviewedAt && (
                    <div className="review-history-box">
                      <div>
                        <strong>Review Decision:</strong> <span style={{ textTransform: 'capitalize' }}>{sub.reviewStatus}</span> by {sub.reviewedBy || 'NGO Reviewer'} on <span className="numeric">{new Date(sub.reviewedAt).toLocaleString()}</span>
                      </div>
                      {sub.reviewNote && (
                        <div>
                          <strong>Note/Reason:</strong> {sub.reviewNote}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Evidence Photos Gallery */}
                  {sub.evidenceFiles && sub.evidenceFiles.length > 0 && (
                    <div className="evidence-gallery">
                      <span className="evidence-gallery-title">
                        Attached Evidence Photos ({sub.evidenceFiles.length}):
                      </span>
                      <div className="evidence-grid">
                        {sub.evidenceFiles.map((ev, i) => (
                          <a
                            key={i}
                            href={ev.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="evidence-card"
                            title={`View full image: ${ev.originalName}`}
                          >
                            <img src={ev.url} alt={ev.originalName} className="evidence-thumb" />
                            <div className="evidence-caption">
                              <span className="evidence-filename" title={ev.originalName}>
                                {ev.originalName}
                              </span>
                              <span className="evidence-filesize">
                                {(ev.size / 1024).toFixed(0)} KB
                              </span>
                            </div>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="submission-meta numeric">
                    <span>
                      <strong>Coordinates:</strong>{' '}
                      {sub.capturedLatitude !== null && sub.capturedLongitude !== null
                        ? `${sub.capturedLatitude}, ${sub.capturedLongitude}`
                        : 'Not specified'}
                      {sub.locationBoundaryVersion ? ` (Boundary v${sub.locationBoundaryVersion})` : ''}
                    </span>
                    <span>
                      <strong>Date:</strong> <span className="numeric">{new Date(sub.createdAt).toLocaleString()}</span>
                    </span>
                    <span>
                      <strong>ID:</strong> {sub._id}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        // Published Projects List
        <section className="section-box">
          <div className="section-header">
            <h2 className="section-title">
              Published Environmental Projects ({publicProjects.length})
            </h2>
            <button
              className="btn btn-secondary btn-small"
              onClick={fetchPublicProjects}
              disabled={publicLoading}
            >
              {publicLoading ? 'Refreshing...' : 'Refresh List'}
            </button>
          </div>

          <p style={{ fontSize: '0.9rem', color: 'var(--mrv-secondary)', marginBottom: '1.25rem' }}>
            Select a published project folder below to view eligibility details and submit field evidence records with photos.
          </p>

          {publicLoading && (
            <LoadingSkeleton label="Loading published projects" />
          )}

          {publicError && (
            <div role="alert" className="alert-message alert-error">{publicError}</div>
          )}

          {!publicLoading && !publicError && publicProjects.length === 0 && (
            <div className="state-message">
              No published projects yet. Projects will appear here when an Admin publishes them. Use Refresh List to check again.
            </div>
          )}

          {!publicLoading && !publicError && publicProjects.length > 0 && (
            <div className="projects-list">
              {publicProjects.map((proj) => (
                <div key={proj._id} className="project-card">
                  <div className="project-top">
                    <div>
                      <h3 className="project-name">{proj.name}</h3>
                      <div style={{ fontSize: '0.875rem', color: 'var(--mrv-secondary)', marginTop: '0.2rem' }}>
                        📍 {proj.location}
                      </div>
                    </div>
                    <span className="badge badge-published">● Published</span>
                  </div>

                  {proj.description && (
                    <p className="project-desc">{proj.description}</p>
                  )}

                  {proj.eligibilityRules?.length > 0 && (
                    <div className="req-section">
                      <span className="req-label">Eligibility Rules:</span>
                      <div className="tag-list">
                        {proj.eligibilityRules.map((rule, idx) => (
                          <span key={idx} className="tag-item">✓ {rule}</span>
                        ))}
                      </div>
                    </div>
                  )}

                  {proj.requiredEvidence?.length > 0 && (
                    <div className="req-section">
                      <span className="req-label">Required Evidence:</span>
                      <div className="tag-list">
                        {proj.requiredEvidence.map((ev, idx) => (
                          <span key={idx} className="tag-item">📎 {ev}</span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="project-meta">
                    <span className="meta-item">
                      <strong>Boundary:</strong>{' '}
                      {proj.boundary?.coordinates
                        ? `Polygon (v${proj.boundaryVersion || 1})`
                        : `Not configured (v${proj.boundaryVersion || 1})`}
                    </span>
                    <span className="meta-item">
                      <strong>Created:</strong>{' '}
                      <span className="numeric">{new Date(proj.createdAt).toLocaleDateString()}</span>
                    </span>
                  </div>

                  <div style={{ marginTop: '0.5rem' }}>
                    <button
                      className="btn"
                      onClick={() => handleSelectProject(proj)}
                    >
                      View & Submit Evidence &rarr;
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

