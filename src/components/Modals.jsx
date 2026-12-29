import React, { useState } from 'react';
import { X, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { KNEE_PROTOCOLS, SYMPTOM_TAGS } from '../engine/protocols';

export function CompleteSessionModal({ patient, protocol, summary, onSave, onClose }) {
  const [painScore, setPainScore] = useState(2);
  const [symptoms, setSymptoms] = useState([]);

  const toggleSymptom = (tag) => {
    setSymptoms((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  };

  const getPainClass = (n) => {
    if (painScore !== n) return 'pain-btn';
    if (n <= 3) return 'pain-btn active-low';
    if (n <= 6) return 'pain-btn active-mid';
    return 'pain-btn active-high';
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({
      protocolId: protocol.id,
      repCount: summary.repCount,
      peakFlexionDeg:
        protocol.type === 'extension'
          ? Math.max(summary.peakFlexionDeg || 0, patient.sessions?.at(-1)?.peakFlexionDeg || 90)
          : summary.peakFlexionDeg,
      minExtensionLagDeg:
        protocol.type === 'extension' && summary.minExtensionLagDeg !== null
          ? summary.minExtensionLagDeg
          : null,
      avgHoldSec: summary.avgHoldSec,
      avgAsymmetryDeg: summary.avgAsymmetryDeg,
      formQualityScore: summary.formQualityScore || 85,
      painScore,
      symptoms,
      flags: summary.flags,
      durationSec: Math.max(15, summary.durationSec || 60),
    });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="complete-title">
      <form className="modal-card" onSubmit={handleSubmit}>
        <div className="modal-header">
          <div>
            <h3 id="complete-title" style={{ fontSize: 18 }}>
              Log Session &amp; Pain Check-In
            </h3>
            <p style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 2 }}>
              {patient.name} · {protocol.name}
            </p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="metrics-grid-2" style={{ border: '1px solid var(--border)', borderRadius: 10, overflow: 'hidden' }}>
            <div className="metric-cell">
              <div className="metric-label">Reps Logged</div>
              <div className="metric-val">{summary.repCount}</div>
            </div>
            <div className="metric-cell">
              <div className="metric-label">
                {protocol.type === 'extension' ? 'Min Extension Lag' : 'Peak Active ROM'}
              </div>
              <div className="metric-val">
                {protocol.type === 'extension'
                  ? `${summary.minExtensionLagDeg ?? '—'}°`
                  : `${summary.peakFlexionDeg}°`}
              </div>
            </div>
            <div className="metric-cell">
              <div className="metric-label">Avg Hold Time</div>
              <div className="metric-val">{summary.avgHoldSec}s</div>
            </div>
            <div className="metric-cell">
              <div className="metric-label">Form Score</div>
              <div className="metric-val">{summary.formQualityScore || '—'}/100</div>
            </div>
          </div>

          <div>
            <label className="field-label">
              Post-session knee pain (0 = none, 10 = severe)
            </label>
            <div className="pain-scale" role="group" aria-label="Pain scale from 0 to 10">
              {Array.from({ length: 11 }, (_, n) => (
                <button
                  key={n}
                  type="button"
                  className={getPainClass(n)}
                  onClick={() => setPainScore(n)}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          {painScore >= 7 && (
            <div className="callout callout-red">
              <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
              <div>
                <strong>Red-flag pain level detected ({painScore}/10).</strong> Stop further
                rehab sets today and flag your physiotherapist. This session will be highlighted
                for urgent clinician review.
              </div>
            </div>
          )}

          <div>
            <label className="field-label">Any symptoms noticed during the set?</label>
            <div className="chip-group">
              {SYMPTOM_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className={`chip-toggle ${symptoms.includes(tag) ? 'selected' : ''}`}
                  onClick={() => toggleSymptom(tag)}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Resume Session
          </button>
          <button type="submit" className="btn btn-primary" id="save-session-btn">
            <CheckCircle2 size={15} />
            Save &amp; Send to Physio
          </button>
        </div>
      </form>
    </div>
  );
}

export function AddPatientModal({ onAdd, onClose }) {
  const [name, setName] = useState('');
  const [age, setAge] = useState('28');
  const [diagnosis, setDiagnosis] = useState('Right ACL Reconstruction');
  const [injuredSide, setInjuredSide] = useState('right');
  const [postOpWeek, setPostOpWeek] = useState('2');
  const [targetFlexionDeg, setTargetFlexionDeg] = useState('115');
  const [weeklySessionGoal, setWeeklySessionGoal] = useState('6');
  const [surgeon, setSurgeon] = useState('Dr. Vikram Rao');
  const [prescribed, setPrescribed] = useState(['heel-slides', 'quad-extension']);

  const toggleProtocol = (id) => {
    setPrescribed((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAdd({
      name: name.trim(),
      age: Number(age) || 30,
      diagnosis: diagnosis.trim() || 'Knee Rehab',
      injuredSide,
      postOpWeek: Number(postOpWeek) || 1,
      targetFlexionDeg: Number(targetFlexionDeg) || 115,
      targetExtensionLagDeg: 0,
      weeklySessionGoal: Number(weeklySessionGoal) || 5,
      surgeon: surgeon.trim() || 'Referring Ortho',
      prescribedProtocolIds: prescribed.length > 0 ? prescribed : ['heel-slides'],
    });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="add-pat-title">
      <form className="modal-card" onSubmit={handleSubmit}>
        <div className="modal-header">
          <h3 id="add-pat-title" style={{ fontSize: 18 }}>
            Onboard Knee Rehab Patient
          </h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="form-grid-2">
            <div>
              <label className="field-label" htmlFor="new-pat-name">Full Name</label>
              <input
                id="new-pat-name"
                className="field-input"
                required
                placeholder="e.g. Kabir Sharma"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="new-pat-age">Age</label>
              <input
                id="new-pat-age"
                className="field-input"
                type="number"
                min="12"
                max="95"
                value={age}
                onChange={(e) => setAge(e.target.value)}
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div>
              <label className="field-label" htmlFor="new-pat-diag">Diagnosis / Procedure</label>
              <input
                id="new-pat-diag"
                className="field-input"
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="new-pat-side">Injured Knee</label>
              <select
                id="new-pat-side"
                className="field-select"
                value={injuredSide}
                onChange={(e) => setInjuredSide(e.target.value)}
              >
                <option value="right">Right Knee</option>
                <option value="left">Left Knee</option>
              </select>
            </div>
          </div>

          <div className="form-grid-2">
            <div>
              <label className="field-label" htmlFor="new-pat-week">Post-Op / Rehab Week</label>
              <input
                id="new-pat-week"
                className="field-input"
                type="number"
                min="1"
                max="52"
                value={postOpWeek}
                onChange={(e) => setPostOpWeek(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="new-pat-target">Target Flexion ROM (°)</label>
              <input
                id="new-pat-target"
                className="field-input"
                type="number"
                min="60"
                max="145"
                value={targetFlexionDeg}
                onChange={(e) => setTargetFlexionDeg(e.target.value)}
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div>
              <label className="field-label" htmlFor="new-pat-goal">Weekly Session Goal</label>
              <input
                id="new-pat-goal"
                className="field-input"
                type="number"
                min="1"
                max="14"
                value={weeklySessionGoal}
                onChange={(e) => setWeeklySessionGoal(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="new-pat-surgeon">Referring Surgeon</label>
              <input
                id="new-pat-surgeon"
                className="field-input"
                value={surgeon}
                onChange={(e) => setSurgeon(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="field-label">Prescribed Home Protocols</label>
            <div className="chip-group">
              {KNEE_PROTOCOLS.map((proto) => (
                <button
                  key={proto.id}
                  type="button"
                  className={`chip-toggle ${prescribed.includes(proto.id) ? 'selected' : ''}`}
                  onClick={() => toggleProtocol(proto.id)}
                >
                  {proto.shortName}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" id="confirm-add-patient">
            Add Patient
          </button>
        </div>
      </form>
    </div>
  );
}

export function EditPrescriptionModal({ patient, onUpdate, onClose }) {
  const [targetFlexionDeg, setTargetFlexionDeg] = useState(String(patient.targetFlexionDeg));
  const [weeklySessionGoal, setWeeklySessionGoal] = useState(String(patient.weeklySessionGoal));
  const [postOpWeek, setPostOpWeek] = useState(String(patient.postOpWeek));
  const [prescribed, setPrescribed] = useState(patient.prescribedProtocolIds || ['heel-slides']);

  const toggleProtocol = (id) => {
    setPrescribed((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onUpdate({
      targetFlexionDeg: Number(targetFlexionDeg) || patient.targetFlexionDeg,
      weeklySessionGoal: Number(weeklySessionGoal) || patient.weeklySessionGoal,
      postOpWeek: Number(postOpWeek) || patient.postOpWeek,
      prescribedProtocolIds: prescribed.length > 0 ? prescribed : ['heel-slides'],
    });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="rx-title">
      <form className="modal-card" onSubmit={handleSubmit}>
        <div className="modal-header">
          <div>
            <h3 id="rx-title" style={{ fontSize: 18 }}>
              Edit Rehab Prescription
            </h3>
            <p style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 2 }}>
              {patient.name} · {patient.diagnosis}
            </p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div className="form-grid-2">
            <div>
              <label className="field-label" htmlFor="rx-target">Target Flexion ROM (°)</label>
              <input
                id="rx-target"
                className="field-input"
                type="number"
                min="60"
                max="145"
                value={targetFlexionDeg}
                onChange={(e) => setTargetFlexionDeg(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="rx-week">Rehab Week</label>
              <input
                id="rx-week"
                className="field-input"
                type="number"
                min="1"
                max="52"
                value={postOpWeek}
                onChange={(e) => setPostOpWeek(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="field-label" htmlFor="rx-goal">Weekly Session Goal</label>
            <input
              id="rx-goal"
              className="field-input"
              type="number"
              min="1"
              max="14"
              value={weeklySessionGoal}
              onChange={(e) => setWeeklySessionGoal(e.target.value)}
            />
          </div>

          <div>
            <label className="field-label">Active Protocols</label>
            <div className="chip-group">
              {KNEE_PROTOCOLS.map((proto) => (
                <button
                  key={proto.id}
                  type="button"
                  className={`chip-toggle ${prescribed.includes(proto.id) ? 'selected' : ''}`}
                  onClick={() => toggleProtocol(proto.id)}
                >
                  {proto.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            Update Prescription
          </button>
        </div>
      </form>
    </div>
  );
}
