import React, { useMemo, useState } from 'react';
import {
  Search,
  UserPlus,
  Link2,
  Printer,
  Download,
  SlidersHorizontal,
  Play,
  AlertTriangle,
  FileText,
  Sparkles,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
  Legend,
} from 'recharts';
import {
  computePatientStats,
  generateSoapDraft,
  exportPatientsToCsv,
} from '../data/store';
import { getProtocolById } from '../engine/protocols';
import { AddPatientModal, EditPrescriptionModal } from './Modals';

export default function ClinicianDashboard({
  patients,
  selectedPatientId,
  onSelectPatient,
  onAddPatient,
  onUpdatePrescription,
  onAddClinicianNote,
  onLaunchSession,
  onCopyShareLink,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'review' | 'on-track'
  const [showAddModal, setShowAddModal] = useState(false);
  const [showRxModal, setShowRxModal] = useState(false);
  const [soapDraft, setSoapDraft] = useState('');

  const enrichedPatients = useMemo(
    () =>
      patients.map((patient) => ({
        patient,
        stats: computePatientStats(patient),
      })),
    [patients]
  );

  const clinicKpis = useMemo(() => {
    const count = enrichedPatients.length || 1;
    const avgGain =
      enrichedPatients.reduce((sum, item) => sum + item.stats.romGainDeg, 0) / count;
    const avgAdherence =
      enrichedPatients.reduce((sum, item) => sum + item.stats.adherencePct, 0) / count;
    const needsReview = enrichedPatients.filter((item) => item.stats.status !== 'on-track').length;

    return {
      total: enrichedPatients.length,
      avgGain: Number(avgGain.toFixed(1)),
      avgAdherence: Math.round(avgAdherence),
      needsReview,
    };
  }, [enrichedPatients]);

  const filteredRoster = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedPatients.filter(({ patient, stats }) => {
      const matchesQuery =
        !q ||
        patient.name.toLowerCase().includes(q) ||
        patient.diagnosis.toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'review' && stats.status !== 'on-track') ||
        (statusFilter === 'on-track' && stats.status === 'on-track');
      return matchesQuery && matchesStatus;
    });
  }, [enrichedPatients, searchQuery, statusFilter]);

  const activeEntry =
    enrichedPatients.find((item) => item.patient.id === selectedPatientId) ||
    enrichedPatients[0];
  const activePatient = activeEntry.patient;
  const activeStats = activeEntry.stats;

  const chartData = useMemo(
    () =>
      activeStats.sessions.map((s) => ({
        date: s.date.slice(5),
        flexion: s.peakFlexionDeg,
        lag: s.minExtensionLagDeg ?? 0,
        pain: s.painScore,
        asymmetry: s.avgAsymmetryDeg ?? 0,
      })),
    [activeStats.sessions]
  );

  const handleDownloadCsv = () => {
    const csv = exportPatientsToCsv(activePatient);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activePatient.name.toLowerCase().replace(/\s+/g, '-')}-rom-log.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveNote = (e) => {
    e.preventDefault();
    if (!soapDraft.trim()) return;
    onAddClinicianNote(activePatient.id, soapDraft.trim());
    setSoapDraft('');
  };

  const renderStatusBadge = (status) => {
    if (status === 'alert') return <span className="badge badge-red">Urgent Review</span>;
    if (status === 'review') return <span className="badge badge-amber">Needs Review</span>;
    return <span className="badge badge-green">On Track</span>;
  };

  return (
    <section>
      <div className="print-only-header">
        <div>
          <h2 style={{ fontSize: 20, color: '#0f5c52' }}>Kinema Clinical ROM Progress Report</h2>
          <p style={{ fontSize: 12, color: '#4c5c57' }}>
            {activePatient.name} · {activePatient.diagnosis} · Generated{' '}
            {new Date().toISOString().slice(0, 10)}
          </p>
        </div>
        <div style={{ fontSize: 12, fontFamily: 'JetBrains Mono, monospace', color: '#4c5c57' }}>
          Referring: {activePatient.surgeon}
        </div>
      </div>

      <div className="session-header no-print">
        <div className="session-title-group">
          <h1>Clinician Portal</h1>
          <div className="session-meta">
            <span>Knee &amp; ACL caseload triage</span>
            <span className="meta-dot" />
            <span>Live ROM, pain &amp; adherence monitoring</span>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          id="open-add-patient-btn"
          onClick={() => setShowAddModal(true)}
        >
          <UserPlus size={15} />
          Add Patient
        </button>
      </div>

      {/* Top KPI Strip */}
      <div className="kpi-strip">
        <div className="kpi-card">
          <div className="kpi-label">Active Knee Patients</div>
          <div className="kpi-value">{clinicKpis.total}</div>
          <div className="kpi-note">Home-rehab links active</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Avg Flexion Gain</div>
          <div className="kpi-value" style={{ color: 'var(--teal)' }}>
            +{clinicKpis.avgGain}°
          </div>
          <div className="kpi-note">Baseline to latest session</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">7-Day Adherence</div>
          <div className="kpi-value">{clinicKpis.avgAdherence}%</div>
          <div className="kpi-note">Target ≥ 75% weekly</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Needs Review</div>
          <div
            className="kpi-value"
            style={{ color: clinicKpis.needsReview > 0 ? 'var(--amber)' : 'var(--green)' }}
          >
            {clinicKpis.needsReview}
          </div>
          <div className="kpi-note">Pain spike, lag, or drop-off</div>
        </div>
      </div>

      {/* Main Split: Roster + Patient Detail */}
      <div className="clinic-layout">
        <aside className="panel roster-column">
          <div className="roster-filters">
            <div className="search-wrap">
              <Search size={14} className="search-icon" />
              <input
                type="search"
                className="search-input"
                placeholder="Search patient or injury…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="filter-pills">
              {[
                { key: 'all', label: `All (${patients.length})` },
                { key: 'review', label: `Review (${clinicKpis.needsReview})` },
                { key: 'on-track', label: 'On Track' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  className={`filter-pill ${statusFilter === tab.key ? 'active' : ''}`}
                  onClick={() => setStatusFilter(tab.key)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="roster-list">
            {filteredRoster.length === 0 ? (
              <div style={{ padding: 20, fontSize: 13, color: 'var(--ink-muted)' }}>
                No patients match this filter.
              </div>
            ) : (
              filteredRoster.map(({ patient, stats }) => (
                <button
                  key={patient.id}
                  type="button"
                  className={`roster-item ${patient.id === activePatient.id ? 'selected' : ''}`}
                  onClick={() => {
                    onSelectPatient(patient.id);
                    setSoapDraft('');
                  }}
                >
                  <div className="roster-row-top">
                    <span className="roster-name">{patient.name}</span>
                    {renderStatusBadge(stats.status)}
                  </div>
                  <div className="roster-diag">{patient.diagnosis}</div>
                  <div className="roster-mini-stats">
                    <span>
                      ROM {stats.latestRom}°/{patient.targetFlexionDeg}°
                    </span>
                    <span>Pain {stats.latestPain}/10</span>
                    <span>{stats.adherencePct}% adh</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </aside>

        {/* Patient Detail Panel */}
        <div className="detail-stack">
          <div className="panel patient-header-panel">
            <div className="patient-header-top">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <h2>{activePatient.name}</h2>
                  {renderStatusBadge(activeStats.status)}
                </div>
                <div className="session-meta">
                  <span>{activePatient.age} yrs</span>
                  <span className="meta-dot" />
                  <span>{activePatient.diagnosis}</span>
                  <span className="meta-dot" />
                  <span>Week {activePatient.postOpWeek}</span>
                  <span className="meta-dot" />
                  <span>{activePatient.surgeon}</span>
                </div>
              </div>

              <div className="header-actions no-print">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() =>
                    onLaunchSession(
                      activePatient.id,
                      activePatient.prescribedProtocolIds?.[0] || 'heel-slides'
                    )
                  }
                >
                  <Play size={13} fill="currentColor" />
                  Measure Now
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  id="copy-patient-link-btn"
                  onClick={() =>
                    onCopyShareLink(
                      activePatient.id,
                      activePatient.prescribedProtocolIds?.[0] || 'heel-slides'
                    )
                  }
                >
                  <Link2 size={14} />
                  Copy Link
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowRxModal(true)}
                >
                  <SlidersHorizontal size={14} />
                  Edit Rx
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleDownloadCsv}
                >
                  <Download size={14} />
                  CSV
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => window.print()}
                >
                  <Printer size={14} />
                  Report PDF
                </button>
              </div>
            </div>

            {activeStats.flags.length > 0 && (
              <div
                className={`callout ${activeStats.status === 'alert' ? 'callout-red' : 'callout-amber'}`}
                style={{ marginTop: 14 }}
              >
                <AlertTriangle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
                <div>
                  <strong>Triage flags:</strong>{' '}
                  {activeStats.flags.map((f) => f.label).join(' · ')}. Review latest pain score (
                  {activeStats.latestPain}/10) and movement compensations before progressing load.
                </div>
              </div>
            )}

            <div className="patient-summary-bar">
              <div>
                <div className="metric-label">Latest Flexion ROM</div>
                <div className="metric-val">
                  {activeStats.latestRom}°
                  <span style={{ fontSize: 12, color: 'var(--ink-muted)', fontWeight: 500 }}>
                    {' '}
                    / {activePatient.targetFlexionDeg}°
                  </span>
                </div>
                <div className="metric-sub" style={{ color: 'var(--green)' }}>
                  +{activeStats.romGainDeg}° since baseline
                </div>
              </div>
              <div>
                <div className="metric-label">Extension Lag</div>
                <div className="metric-val">{activeStats.latestLag}°</div>
                <div className="metric-sub">Goal: 0° full lock</div>
              </div>
              <div>
                <div className="metric-label">Latest Pain (VAS)</div>
                <div
                  className="metric-val"
                  style={{
                    color:
                      activeStats.latestPain >= 7
                        ? 'var(--red)'
                        : activeStats.latestPain >= 5
                          ? 'var(--amber)'
                          : 'var(--ink)',
                  }}
                >
                  {activeStats.latestPain}/10
                </div>
                <div className="metric-sub">Self-reported post-set</div>
              </div>
              <div>
                <div className="metric-label">7-Day Adherence</div>
                <div className="metric-val">{activeStats.adherencePct}%</div>
                <div className="metric-sub">{activeStats.totalSessions} total sessions</div>
              </div>
            </div>
          </div>

          {/* Progress Charts */}
          <div className="charts-grid">
            <div className="panel">
              <div className="panel-header">
                <div>
                  <h3 style={{ fontSize: 15 }}>Active Knee Flexion ROM</h3>
                  <p style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                    Peak degrees vs PT discharge target ({activePatient.targetFlexionDeg}°)
                  </p>
                </div>
              </div>
              <div className="panel-body">
                <div className="chart-box">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                      <defs>
                        <linearGradient id="romFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#0f5c52" stopOpacity={0.22} />
                          <stop offset="95%" stopColor="#0f5c52" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e8ece9" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#6f7f7a' }} axisLine={false} tickLine={false} />
                      <YAxis domain={[0, 145]} tick={{ fontSize: 11, fill: '#6f7f7a' }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: 10,
                          border: '1px solid #e1e6e2',
                          fontSize: 12,
                          fontFamily: 'JetBrains Mono, monospace',
                        }}
                      />
                      <ReferenceLine
                        y={activePatient.targetFlexionDeg}
                        stroke="#147a53"
                        strokeDasharray="5 4"
                        label={{
                          value: `Target ${activePatient.targetFlexionDeg}°`,
                          position: 'insideBottomLeft',
                          dy: -4,
                          fontSize: 11,
                          fill: '#147a53',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="flexion"
                        name="Flexion (°)"
                        stroke="#0f5c52"
                        strokeWidth={2.5}
                        fill="url(#romFill)"
                        activeDot={{ r: 5 }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div className="panel">
              <div className="panel-header">
                <div>
                  <h3 style={{ fontSize: 15 }}>Pain (VAS) &amp; Extension Lag</h3>
                  <p style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                    Lower is better — watch for upward pain spikes
                  </p>
                </div>
              </div>
              <div className="panel-body">
                <div className="chart-box">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e8ece9" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#6f7f7a' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#6f7f7a' }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: 10,
                          border: '1px solid #e1e6e2',
                          fontSize: 12,
                          fontFamily: 'JetBrains Mono, monospace',
                        }}
                      />
                      <Legend
                        iconType="circle"
                        iconSize={8}
                        wrapperStyle={{ fontSize: 11, paddingTop: 4 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="pain"
                        name="Pain (0-10)"
                        stroke="#b42318"
                        strokeWidth={2.2}
                        dot={{ r: 3.5 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="lag"
                        name="Ext Lag (°)"
                        stroke="#ad620a"
                        strokeWidth={2.2}
                        dot={{ r: 3.5 }}
                        connectNulls
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>

          {/* Session Log Table */}
          <div className="panel">
            <div className="panel-header">
              <h3 style={{ fontSize: 15 }}>Recorded Session History</h3>
              <span className="badge badge-neutral mono">
                {activeStats.sessions.length} entries
              </span>
            </div>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Protocol</th>
                    <th>Reps</th>
                    <th>ROM</th>
                    <th>Lag</th>
                    <th>Hold</th>
                    <th>Asym</th>
                    <th>Pain</th>
                    <th>Score</th>
                    <th>Notes / Flags</th>
                  </tr>
                </thead>
                <tbody>
                  {[...activeStats.sessions].reverse().map((s) => (
                    <tr key={s.id}>
                      <td className="mono">{s.date}</td>
                      <td>{getProtocolById(s.protocolId).shortName}</td>
                      <td className="mono">{s.repCount}</td>
                      <td className="mono" style={{ fontWeight: 600 }}>
                        {s.peakFlexionDeg}°
                      </td>
                      <td className="mono">{s.minExtensionLagDeg ?? '—'}°</td>
                      <td className="mono">{s.avgHoldSec}s</td>
                      <td className="mono">
                        {s.avgAsymmetryDeg !== null ? `${s.avgAsymmetryDeg}°` : '—'}
                      </td>
                      <td>
                        <span
                          className={`badge mono ${
                            s.painScore >= 7
                              ? 'badge-red'
                              : s.painScore >= 5
                                ? 'badge-amber'
                                : 'badge-green'
                          }`}
                        >
                          {s.painScore}/10
                        </span>
                      </td>
                      <td className="mono">{s.formQualityScore}</td>
                      <td style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                        {s.flags?.length > 0
                          ? s.flags.map((f) => f.label).join(', ')
                          : s.symptoms?.length > 0
                            ? s.symptoms.join(', ')
                            : 'Clean session'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Clinical SOAP Note Builder */}
          <div className="panel">
            <div className="panel-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <FileText size={16} color="var(--teal)" />
                <h3 style={{ fontSize: 15 }}>Clinical SOAP Notes</h3>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm no-print"
                id="draft-soap-btn"
                onClick={() => setSoapDraft(generateSoapDraft(activePatient, activeStats))}
              >
                <Sparkles size={13} />
                Auto-Draft from Latest Telemetry
              </button>
            </div>
            <div className="panel-body">
              <form className="no-print" onSubmit={handleSaveNote}>
                <textarea
                  className="soap-textarea"
                  placeholder="Write a clinical progress note or click Auto-Draft to populate S/O/A/P from the latest tracked session…"
                  value={soapDraft}
                  onChange={(e) => setSoapDraft(e.target.value)}
                />
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
                  <button
                    type="submit"
                    className="btn btn-primary btn-sm"
                    disabled={!soapDraft.trim()}
                  >
                    Save Clinical Note
                  </button>
                </div>
              </form>

              <div className="note-list">
                {(activePatient.clinicianNotes || []).map((note) => (
                  <div className="note-item" key={note.id}>
                    <div className="note-meta">
                      {note.author} · {note.date}
                    </div>
                    <div>{note.text}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {showAddModal && (
        <AddPatientModal
          onAdd={(newPat) => {
            onAddPatient(newPat);
            setShowAddModal(false);
          }}
          onClose={() => setShowAddModal(false)}
        />
      )}

      {showRxModal && (
        <EditPrescriptionModal
          patient={activePatient}
          onUpdate={(updates) => {
            onUpdatePrescription(activePatient.id, updates);
            setShowRxModal(false);
          }}
          onClose={() => setShowRxModal(false)}
        />
      )}
    </section>
  );
}
