import React from 'react';

export function GeospatialSummary({ project }) {
  return <section className="geo-summary" aria-label="Project geospatial details">
    <div className="geo-panel">
      <span className="panel-eyebrow">Measurement</span><h3>Project coordinates</h3>
      <dl className="coordinate-grid">
        <div><dt>Latitude</dt><dd className="numeric">{project.latitude ?? '\u2014'}</dd></div>
        <div><dt>Longitude</dt><dd className="numeric">{project.longitude ?? '\u2014'}</dd></div>
      </dl>
      <p className="panel-note">Project reference coordinates</p>
    </div>
    <div className="geo-panel">
      <span className="panel-eyebrow">Geospatial boundary</span><h3>Boundary geometry</h3>
      <span className={`badge ${project.boundary?.coordinates ? 'badge-info' : 'badge-idle'}`}>
        {project.boundary?.coordinates ? 'Polygon configured' : 'Boundary unavailable'}
      </span>
      <p className="panel-note">Boundary version <span className="numeric">{project.boundaryVersion || 1}</span></p>
      {project.boundary?.coordinates && <details className="boundary-disclosure"><summary>Inspect GeoJSON coordinates</summary>
        <pre className="numeric">{JSON.stringify(project.boundary, null, 2)}</pre>
      </details>}
    </div>
  </section>;
}

export function RecordsTable({ records, kind = 'submission', label, projectName }) {
  const projects = kind === 'project';
  return <section className="records-panel" aria-label={label}>
    <div className="records-heading"><h3>{label}</h3><span className="records-count"><span className="numeric">{records.length}</span> loaded records</span></div>
    <div className="records-scroll" tabIndex={0} role="region" aria-label={`${label} scrollable table`}>
      <table className="records-table">
        <caption className="sr-only">{label}. Full record details and available actions follow this table.</caption>
        <thead><tr><th scope="col">{projects ? 'Project' : 'Project / contributor'}</th><th scope="col">Record ID</th><th scope="col">Measurement</th><th scope="col">Reporting</th><th scope="col">{projects ? 'Lifecycle' : 'Verification'}</th><th scope="col">Created</th></tr></thead>
        <tbody>{records.map(record => <tr key={record._id}>
          <td><strong>{projects ? record.name : record.projectId?.name || projectName || 'Unknown project'}</strong>
            <span className="table-secondary">{projects ? record.location : record.contributorId || 'Anonymous Contributor'}</span></td>
          <td className="numeric record-id">{record._id}</td>
          <td>{projects ? <span className="badge badge-info">{record.boundary?.coordinates ? 'Polygon configured' : 'No boundary'}</span>
            : <span className={`badge ${record.locationCheckStatus === 'inside' ? 'badge-info' : record.locationCheckStatus === 'outside' ? 'badge-pending' : 'badge-idle'}`}>{record.locationCheckStatus || 'not_checked'}</span>}</td>
          <td><span className="badge badge-info">{projects ? <><span className="numeric">{record.requiredEvidence?.length || 0}</span> evidence requirements</> : <><span className="numeric">{record.evidenceFiles?.length || 0}</span> attached photos</>}</span></td>
          <td><span className={`badge badge-${projects ? record.status || 'draft' : record.reviewStatus || 'pending'}`}>{projects ? record.status || 'draft' : record.reviewStatus || 'pending'}</span></td>
          <td className="numeric">{new Date(record.createdAt).toLocaleDateString()}</td>
        </tr>)}</tbody>
      </table>
    </div>
    <p className="records-footer">{projects ? 'Manage project status in the records below.' : 'Inspect the evidence and review history in the records below.'}</p>
  </section>;
}
