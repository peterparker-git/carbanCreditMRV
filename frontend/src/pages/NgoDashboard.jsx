import { RecordsTable } from '../components/MrvRecords.jsx';
import React, { useState, useEffect } from 'react';
import { LoadingSkeleton, MetricCard } from '../components/DashboardShell.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export default function NgoDashboard() {
  const { authFetch } = useAuth();

  // All Submissions State
  const [allSubmissions, setAllSubmissions] = useState([]);
  const [allSubmissionsLoading, setAllSubmissionsLoading] = useState(false);
  const [allSubmissionsError, setAllSubmissionsError] = useState('');
  const [reviewFilter, setReviewFilter] = useState('all');
  const [reviewingId, setReviewingId] = useState(null);
  const [editingDecisionId, setEditingDecisionId] = useState(null);
  const [activeActionDialog, setActiveActionDialog] = useState(null);
  const [reviewActionError, setReviewActionError] = useState('');
  const [reviewActionSuccess, setReviewActionSuccess] = useState('');

  // Fetch all submissions
  const fetchAllSubmissions = async () => {
    setAllSubmissionsLoading(true);
    setAllSubmissionsError('');
    try {
      const res = await authFetch(`${API_BASE_URL}/submissions`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load submissions for review');
      setAllSubmissions(Array.isArray(data) ? data : []);
    } catch (err) {
      setAllSubmissionsError(err.message || 'Failed to load submissions');
    } finally {
      setAllSubmissionsLoading(false);
    }
  };

  // Handle Review Decision
  const handleExecuteReviewDecision = async (submissionId, decisionStatus, note) => {
    setReviewActionError('');
    setReviewActionSuccess('');

    if (decisionStatus === 'rejected' && (!note || !note.trim())) {
      setReviewActionError('Rejection requires a documented reason.');
      return;
    }

    setReviewingId(submissionId);
    try {
      const payload = {
        reviewStatus: decisionStatus,
        reviewNote: note ? note.trim() : null
      };

      const res = await authFetch(`${API_BASE_URL}/submissions/${submissionId}/review`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update review status');

      setReviewActionSuccess(
        `Submission marked as "${decisionStatus}". Decision timestamp recorded.`
      );
      setActiveActionDialog(null);
      setEditingDecisionId(null);
      await fetchAllSubmissions();
    } catch (err) {
      setReviewActionError(err.message || 'Review decision update failed');
    } finally {
      setReviewingId(null);
    }
  };

  useEffect(() => {
    fetchAllSubmissions();
  }, []);

  const filteredSubmissions = allSubmissions.filter((s) => {
    if (reviewFilter === 'all') return true;
    return s.reviewStatus === reviewFilter;
  });

  return (
    <div className="dashboard-page">
      <div className="kpi-grid" aria-label="Loaded record summary"><MetricCard label="Total submissions" value={allSubmissions.length} tone="neutral" loading={allSubmissionsLoading} /><MetricCard label="Pending review" value={allSubmissions.filter(record => record.reviewStatus === 'pending').length} tone="amber" loading={allSubmissionsLoading} /><MetricCard label="Approved" value={allSubmissions.filter(record => record.reviewStatus === 'approved').length} tone="emerald" loading={allSubmissionsLoading} /><MetricCard label="Field review" value={allSubmissions.filter(record => record.reviewStatus === 'field_review').length} tone="cobalt" loading={allSubmissionsLoading} /></div>
      <div className="info-note" style={{ marginBottom: '1.25rem' }}>
        <strong>NGO Review Dashboard:</strong> Human reviewer interface to audit contributor evidence, inspect field photos, and record approval, rejection, or field verification decisions. (Demonstration prototype mode).
      </div>

      {/* Filter & Action Bar */}
      <div className="review-filter-bar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1.25rem' }}>
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
          <button
            className={`btn btn-small ${reviewFilter === 'all' ? '' : 'btn-secondary'}`}
            aria-pressed={reviewFilter === 'all'}
            onClick={() => setReviewFilter('all')}
          >
            All ({allSubmissions.length})
          </button>
          <button
            className={`btn btn-small ${reviewFilter === 'pending' ? '' : 'btn-secondary'}`}
            aria-pressed={reviewFilter === 'pending'}
            onClick={() => setReviewFilter('pending')}
          >
            Pending ({allSubmissions.filter((s) => s.reviewStatus === 'pending').length})
          </button>
          <button
            className={`btn btn-small ${reviewFilter === 'field_review' ? '' : 'btn-secondary'}`}
            aria-pressed={reviewFilter === 'field_review'}
            onClick={() => setReviewFilter('field_review')}
          >
            Field Review ({allSubmissions.filter((s) => s.reviewStatus === 'field_review').length})
          </button>
          <button
            className={`btn btn-small ${reviewFilter === 'approved' ? '' : 'btn-secondary'}`}
            aria-pressed={reviewFilter === 'approved'}
            onClick={() => setReviewFilter('approved')}
          >
            Approved ({allSubmissions.filter((s) => s.reviewStatus === 'approved').length})
          </button>
          <button
            className={`btn btn-small ${reviewFilter === 'rejected' ? '' : 'btn-secondary'}`}
            aria-pressed={reviewFilter === 'rejected'}
            onClick={() => setReviewFilter('rejected')}
          >
            Rejected ({allSubmissions.filter((s) => s.reviewStatus === 'rejected').length})
          </button>
        </div>

        <button
          className="btn btn-secondary btn-small"
          onClick={fetchAllSubmissions}
          disabled={allSubmissionsLoading}
        >
          {allSubmissionsLoading ? 'Refreshing...' : 'Refresh Reviews'}
        </button>
      </div>

      {reviewActionError && (
        <div role="alert" className="alert-message alert-error" style={{ marginBottom: '1rem' }}>
          {reviewActionError}
        </div>
      )}

      {reviewActionSuccess && (
        <div role="status" className="alert-message alert-success" style={{ marginBottom: '1rem' }}>
          {reviewActionSuccess}
        </div>
      )}

      {allSubmissionsLoading && (
        <LoadingSkeleton label="Loading submissions for review" />
      )}

      {allSubmissionsError && (
        <div role="alert" className="alert-message alert-error">{allSubmissionsError}</div>
      )}

      {!allSubmissionsLoading && !allSubmissionsError && filteredSubmissions.length === 0 && (
        <div className="state-message">
          No evidence records match the selected filter "{reviewFilter}".
        </div>
      )}

      {!allSubmissionsLoading && !allSubmissionsError && filteredSubmissions.length > 0 && (
        <div className="record-collection"><RecordsTable records={filteredSubmissions} label="Evidence review register" /><div className="projects-list">
          {filteredSubmissions.map((sub) => (
            <div key={sub._id} className="project-card">
              {/* Header */}
              <div className="project-top">
                <div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--mrv-cobalt)', fontWeight: 600 }}>
                    📁 Project: {sub.projectId?.name || 'Unknown Project'}
                  </div>
                  <h3 className="project-name" style={{ fontSize: '1rem', marginTop: '0.2rem' }}>
                    {sub.contributorId ? `👤 ${sub.contributorId}` : '👤 Anonymous Contributor'}
                  </h3>
                  <div style={{ fontSize: '0.8rem', color: 'var(--mrv-secondary)' }}>
                    Submitted on <span className="numeric">{new Date(sub.createdAt).toLocaleString()}</span>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.35rem' }}>
                  <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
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
                      ● Review: {sub.reviewStatus || 'pending'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '0.3rem' }}>
                    <span className="badge badge-info" style={{ fontSize: '0.75rem' }}>AI: {sub.aiStatus}</span>
                    {sub.locationCheckStatus === 'inside' ? (
                      <span className="badge badge-published" style={{ fontSize: '0.75rem' }} title="Verified inside project boundary polygon">
                        ✓ Inside Boundary
                      </span>
                    ) : sub.locationCheckStatus === 'outside' ? (
                      <span className="badge" style={{ fontSize: '0.75rem', background: 'var(--mrv-amber-soft)', color: 'var(--mrv-amber)', border: '1px solid var(--mrv-border)' }} title="Coordinates fall outside project boundary polygon">
                        ⚠ Outside Boundary
                      </span>
                    ) : (
                      <span className="badge badge-idle" style={{ fontSize: '0.75rem' }}>
                        — Loc: {sub.locationCheckStatus || 'not_checked'}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="mrv-stages" aria-label="MRV stages">
                <span className="stage stage-measurement"><strong>Measurement</strong><span>{sub.locationCheckStatus || 'not_checked'}</span></span>
                <span className="stage stage-reporting"><strong>Reporting</strong><span>Submitted</span></span>
                <span className={`stage stage-verification stage-${sub.reviewStatus || 'pending'}`}><strong>Verification</strong><span>{sub.reviewStatus || 'pending'}</span></span>
              </div>
              {/* Activity Description */}
              <div style={{ background: 'var(--mrv-muted)', padding: '0.75rem', borderRadius: '6px', border: '1px solid var(--mrv-border)' }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--mrv-secondary)', marginBottom: '0.2rem', fontWeight: 600 }}>
                  Activity Description:
                </div>
                <p style={{ fontSize: '0.9rem', color: 'var(--mrv-text)', lineHeight: '1.4' }}>
                  {sub.activityDescription}
                </p>
              </div>

              {/* Location coordinates */}
              <div className="measurement-readout" style={{ fontSize: '0.8rem', color: 'var(--mrv-secondary)' }}>
                <strong>Coordinates:</strong>{' '}
                <span className="numeric">{sub.capturedLatitude !== null && sub.capturedLongitude !== null
                  ? `${sub.capturedLatitude}, ${sub.capturedLongitude}`
                  : 'Not specified'}
                {sub.locationBoundaryVersion ? ` (Boundary v${sub.locationBoundaryVersion})` : ''}</span>
              </div>

              {/* Evidence Photos */}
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

              {/* Prior Review History Note if present */}
              {sub.reviewedAt && (
                <div className="review-history-box">
                  <div>
                    <strong>Review Record:</strong> Status set to <span style={{ textTransform: 'capitalize' }}>{sub.reviewStatus}</span> on <span className="numeric">{new Date(sub.reviewedAt).toLocaleString()}</span>
                  </div>
                  {sub.reviewNote && (
                    <div>
                      <strong>Decision Note / Reason:</strong> {sub.reviewNote}
                    </div>
                  )}
                </div>
              )}

              {/* Review Decision Controls */}
              <div className="review-panel">
                {sub.reviewStatus === 'pending' ? (
                  <>
                    <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--mrv-text)' }}>
                      Review Decision Actions:
                    </div>
                    <div className="review-btn-group">
                      <button
                        type="button"
                        className="btn btn-approve btn-small"
                        disabled={reviewingId === sub._id}
                        onClick={() => setActiveActionDialog({ id: sub._id, type: 'approve', note: '' })}
                      >
                        ✓ Approve Submission
                      </button>

                      <button
                        type="button"
                        className="btn btn-field-review btn-small"
                        disabled={reviewingId === sub._id}
                        onClick={() => setActiveActionDialog({ id: sub._id, type: 'field_review', note: '' })}
                      >
                        🔍 Flag for Field Review
                      </button>

                      <button
                        type="button"
                        className="btn btn-reject btn-small"
                        disabled={reviewingId === sub._id}
                        onClick={() => setActiveActionDialog({ id: sub._id, type: 'reject', note: '' })}
                      >
                        ✕ Reject Submission
                      </button>
                    </div>
                  </>
                ) : sub.reviewStatus === 'field_review' ? (
                  <>
                    <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--mrv-amber)' }}>
                      🔍 Field Verification Actions (Ground Audit Pending):
                    </div>
                    <div className="review-btn-group">
                      <button
                        type="button"
                        className="btn btn-approve btn-small"
                        disabled={reviewingId === sub._id}
                        onClick={() => setActiveActionDialog({ id: sub._id, type: 'approve', note: '' })}
                      >
                        ✓ Approve Submission (Audit Satisfied)
                      </button>

                      <button
                        type="button"
                        className="btn btn-reject btn-small"
                        disabled={reviewingId === sub._id}
                        onClick={() => setActiveActionDialog({ id: sub._id, type: 'reject', note: '' })}
                      >
                        ✕ Reject Submission (Audit Failed)
                      </button>
                    </div>
                  </>
                ) : (
                  // Finalized (Approved or Rejected)
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <span style={{ fontSize: '0.85rem', fontWeight: 600, color: sub.reviewStatus === 'approved' ? 'var(--mrv-emerald)' : 'var(--mrv-red)' }}>
                        {sub.reviewStatus === 'approved' ? '✓ Review Completed: Approved' : '✕ Review Completed: Rejected'}
                      </span>
                      <button
                        type="button"
                        className="btn btn-secondary btn-small"
                        style={{ fontSize: '0.75rem', padding: '0.2rem 0.6rem' }}
                        onClick={() => {
                          if (editingDecisionId === sub._id) {
                            setEditingDecisionId(null);
                            setActiveActionDialog(null);
                          } else {
                            setEditingDecisionId(sub._id);
                          }
                        }}
                      >
                        {editingDecisionId === sub._id ? 'Cancel' : 'Modify Decision'}
                      </button>
                    </div>

                    {editingDecisionId === sub._id && (
                      <div style={{ marginTop: '0.75rem', borderTop: '1px solid var(--mrv-border)', paddingTop: '0.75rem' }}>
                        <div style={{ fontSize: '0.8rem', color: 'var(--mrv-secondary)', marginBottom: '0.5rem' }}>
                          Modify review decision to:
                        </div>
                        <div className="review-btn-group">
                          {sub.reviewStatus !== 'approved' && (
                            <button
                              type="button"
                              className="btn btn-approve btn-small"
                              disabled={reviewingId === sub._id}
                              onClick={() => setActiveActionDialog({ id: sub._id, type: 'approve', note: '' })}
                            >
                              ✓ Approve Submission
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-field-review btn-small"
                            disabled={reviewingId === sub._id}
                            onClick={() => setActiveActionDialog({ id: sub._id, type: 'field_review', note: '' })}
                          >
                            🔍 Flag for Field Review
                          </button>
                          {sub.reviewStatus !== 'rejected' && (
                            <button
                              type="button"
                              className="btn btn-reject btn-small"
                              disabled={reviewingId === sub._id}
                              onClick={() => setActiveActionDialog({ id: sub._id, type: 'reject', note: '' })}
                            >
                              ✕ Reject Submission
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </>
                )}

                {/* Inline Decision Dialog */}
                {activeActionDialog && activeActionDialog.id === sub._id && (
                  <div className="review-dialog">
                    <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--mrv-text)' }}>
                      {activeActionDialog.type === 'approve' && 'Confirm Approval'}
                      {activeActionDialog.type === 'reject' && 'Specify Rejection Reason (Required)'}
                      {activeActionDialog.type === 'field_review' && 'Flag for In-Person Field Verification'}
                    </div>

                    <textarea
                      className="textarea"
                      placeholder={
                        activeActionDialog.type === 'reject'
                          ? 'Document the specific reason for rejecting this evidence record (required)...'
                          : activeActionDialog.type === 'field_review'
                          ? 'Explain why in-person physical audit is requested (e.g. uncertain boundaries, canopy mismatch)...'
                          : 'Optional approval notes (e.g. verified saplings meet criteria)...'
                      }
                      value={activeActionDialog.note}
                      onChange={(e) => setActiveActionDialog({ ...activeActionDialog, note: e.target.value })}
                      disabled={reviewingId === sub._id}
                    />

                    <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-small"
                        disabled={reviewingId === sub._id}
                        onClick={() => setActiveActionDialog(null)}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className={`btn btn-small ${
                          activeActionDialog.type === 'approve'
                            ? 'btn-approve'
                            : activeActionDialog.type === 'reject'
                            ? 'btn-reject'
                            : 'btn-field-review'
                        }`}
                        disabled={reviewingId === sub._id}
                        onClick={() => {
                          handleExecuteReviewDecision(
                            sub._id,
                            activeActionDialog.type === 'approve'
                              ? 'approved'
                              : activeActionDialog.type === 'reject'
                              ? 'rejected'
                              : 'field_review',
                            activeActionDialog.note
                          );
                        }}
                      >
                        {reviewingId === sub._id ? 'Saving Decision...' : 'Confirm Decision'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div></div>
      )}
    </div>
  );
}

