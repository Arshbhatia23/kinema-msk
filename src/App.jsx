import React, { useEffect, useState, useCallback } from 'react';
import { Activity, Stethoscope, Video, Check } from 'lucide-react';
import { loadPatients, savePatients } from './data/store';
import PatientSession from './components/PatientSession';
import ClinicianDashboard from './components/ClinicianDashboard';

function readInitialParams() {
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('mode') === 'clinician' ? 'clinician' : 'patient';
  const patient = params.get('patient') || null;
  const protocol = params.get('protocol') || 'heel-slides';
  return { mode, patient, protocol };
}

export default function App() {
  const [patients, setPatients] = useState(() => loadPatients());
  const initial = readInitialParams();
  const [mode, setMode] = useState(initial.mode);
  const [selectedPatientId, setSelectedPatientId] = useState(() => {
    const list = loadPatients();
    if (initial.patient && list.some((p) => p.id === initial.patient)) {
      return initial.patient;
    }
    return list[0].id;
  });
  const [protocolId, setProtocolId] = useState(initial.protocol);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    savePatients(patients);
  }, [patients]);

  const showToast = useCallback((message) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 3200);
  }, []);

  const selectedPatient =
    patients.find((p) => p.id === selectedPatientId) || patients[0];

  const handleCompleteSession = (patientId, sessionPayload) => {
    const newEntry = {
      ...sessionPayload,
      id: `s-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
    };
    setPatients((prev) =>
      prev.map((p) =>
        p.id === patientId
          ? { ...p, sessions: [...(p.sessions || []), newEntry] }
          : p
      )
    );
    showToast(
      sessionPayload.painScore >= 7
        ? 'Session saved and flagged for urgent PT review.'
        : 'Session logged and synced to Clinician Portal.'
    );
    setMode('clinician');
  };

  const handleAddPatient = (payload) => {
    const id = `pat-${Date.now()}`;
    const newPatient = {
      ...payload,
      id,
      surgeryDate: new Date().toISOString().slice(0, 10),
      clinicianNotes: [
        {
          id: `n-${Date.now()}`,
          date: new Date().toISOString().slice(0, 10),
          author: 'PT Onboarding',
          text: `Patient enrolled on ${payload.diagnosis}. Target ROM ${payload.targetFlexionDeg}°, ${payload.weeklySessionGoal} sessions/week.`,
        },
      ],
      sessions: [],
    };
    setPatients((prev) => [newPatient, ...prev]);
    setSelectedPatientId(id);
    showToast(`Onboarded ${payload.name}.`);
  };

  const handleUpdatePrescription = (patientId, updates) => {
    setPatients((prev) =>
      prev.map((p) => (p.id === patientId ? { ...p, ...updates } : p))
    );
    showToast('Rehab prescription updated.');
  };

  const handleAddClinicianNote = (patientId, text) => {
    const note = {
      id: `note-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      author: 'PT Clinician',
      text,
    };
    setPatients((prev) =>
      prev.map((p) =>
        p.id === patientId
          ? { ...p, clinicianNotes: [note, ...(p.clinicianNotes || [])] }
          : p
      )
    );
    showToast('Clinical note saved to chart.');
  };

  const handleCopyShareLink = async (patientId, protoId) => {
    const url = new URL(window.location.href);
    url.searchParams.set('mode', 'patient');
    url.searchParams.set('patient', patientId);
    url.searchParams.set('protocol', protoId);
    try {
      await navigator.clipboard.writeText(url.toString());
      showToast('Shareable patient rehab link copied.');
    } catch {
      showToast(`Link ready: ?mode=patient&patient=${patientId}`);
    }
  };

  const handleLaunchSession = (patientId, protoId) => {
    setSelectedPatientId(patientId);
    setProtocolId(protoId);
    setMode('patient');
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <a
            href="#top"
            className="brand"
            onClick={(e) => {
              e.preventDefault();
              setMode('patient');
            }}
          >
            <div className="brand-mark" aria-hidden="true">
              <Activity size={18} strokeWidth={2.4} />
            </div>
            <div className="brand-text">
              <span className="brand-name">Kinema</span>
              <span className="brand-sub">Knee &amp; ACL Rehab Copilot</span>
            </div>
          </a>

          <nav className="mode-switch" aria-label="Workspace mode">
            <button
              type="button"
              id="nav-patient-tab"
              className={`mode-tab ${mode === 'patient' ? 'active' : ''}`}
              onClick={() => setMode('patient')}
            >
              <Video size={14} />
              Patient Session
            </button>
            <button
              type="button"
              id="nav-clinician-tab"
              className={`mode-tab ${mode === 'clinician' ? 'active' : ''}`}
              onClick={() => setMode('clinician')}
            >
              <Stethoscope size={14} />
              Clinician Portal
            </button>
          </nav>

          <div className="topbar-right">
            <label className="patient-switcher" htmlFor="global-patient-select">
              <span className="patient-switcher-label">Patient</span>
              <select
                id="global-patient-select"
                className="patient-select"
                value={selectedPatient.id}
                onChange={(e) => setSelectedPatientId(e.target.value)}
              >
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </header>

      <main className="main-container">
        {mode === 'patient' ? (
          <PatientSession
            patient={selectedPatient}
            protocolId={protocolId}
            onSelectProtocol={setProtocolId}
            onCompleteSession={handleCompleteSession}
          />
        ) : (
          <ClinicianDashboard
            patients={patients}
            selectedPatientId={selectedPatient.id}
            onSelectPatient={setSelectedPatientId}
            onAddPatient={handleAddPatient}
            onUpdatePrescription={handleUpdatePrescription}
            onAddClinicianNote={handleAddClinicianNote}
            onLaunchSession={handleLaunchSession}
            onCopyShareLink={handleCopyShareLink}
          />
        )}
      </main>

      <footer className="app-footer">
        <div className="app-footer-inner">
          <span>
            Kinema v1 Prototype · On-device MediaPipe 3D pose tracking — video never leaves the
            browser.
          </span>
          <span>
            Clinician-prescribed monitoring tool only; not an autonomous diagnostic medical device.
          </span>
        </div>
      </footer>

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <Check size={16} color="#2dd4bf" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
