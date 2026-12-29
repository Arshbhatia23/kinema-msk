# Kinema — Digital Knee & ACL Rehab Copilot

A clinician-prescribed digital MSK rehabilitation web app built as the product pivot from [AI_Gym_Trainer](https://github.com/Arshbhatia23/AI_Gym_Trainer).

Instead of counting gym reps with hardcoded 2D angle thresholds, Kinema runs **on-device 3D pose estimation** directly in the browser to measure **clinical range of motion (ROM), extension lag, hold duration, left/right asymmetry, pain check-ins, and weekly adherence**—connected live to a Physiotherapist Copilot portal.

## Key Capabilities

- **On-Device Vision (Zero Server GPU Cost & Privacy-First):** Uses `@mediapipe/tasks-vision` (`PoseLandmarker`) via WebGL/WASM directly in the browser so patient video never leaves the device.
- **Interactive Motion Simulator:** Toggle between **Live Camera** and **Simulate Motion** to test every protocol, goniometer arc, rep state transition, and warning cue even without a webcam.
- **Clinical Biomechanics Engine (`src/engine/`):**
  - `protocols.js` — Declarative Knee & ACL protocols (`Heel Slide`, `Seated Knee Extension`, `Rehab Mini-Squat`, `Single-Leg Control Hold`).
  - `filters.js` — One-Euro adaptive smoothing filter, 3D vector dot-product angles (`pose_world_landmarks` with 2D fallback), frontal-plane valgus proxy, and explicit landmark visibility gating.
  - `repStateMachine.js` — Hysteresis + hold-timer state machine emitting structured telemetry per rep (`peakRomDeg`, `concentricMs`, `eccentricMs`, `holdAchievedMs`, `asymmetryDeg`, `compensationFlags`, `qualityScore`).
- **Clinical Goniometer Convention:** Reports knee flexion the way physiotherapists read a handheld goniometer (`0°` = straight leg, `130°` = deep bend).
- **Clinician Portal (`src/components/ClinicianDashboard.jsx`):**
  - Caseload triage KPIs & status filters (`Urgent Review`, `Needs Review`, `On Track`).
  - Interactive ROM-vs-target & Pain/Extension Lag charts (`recharts`).
  - One-click **Shareable Patient Rehab Link** (`?mode=patient&patient=<id>&protocol=<id>`).
  - Auto-drafted **Clinical SOAP Notes**, **CSV export**, and print-ready **PDF progress report**.
- **Local-First Persistence:** Seeded with sample ACL/knee rehab patients and persisted automatically in `localStorage`.

## Run Locally

```bash
npm install
npm run dev
```

Build production bundle:

```bash
npm run build
```

## Deploy Live (Vercel / Netlify)

1. Push this repository to GitHub.
2. Import into Vercel or Netlify (framework: **Vite**, build command: `npm run build`, output directory: `dist`).
3. HTTPS is enabled automatically—required for mobile & desktop webcam access.

## Clinical Disclaimer

Kinema v1 is a clinician-prescribed movement monitoring and progress-tracking prototype—**not** an autonomous diagnostic or treatment medical device.
