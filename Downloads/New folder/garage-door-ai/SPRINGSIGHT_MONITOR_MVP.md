# SpringSight Monitor MVP

SpringSight Monitor is the B2B predictive maintenance extension of GarageGuard AI.

Core promise:

> Help garage door companies catch problems early, contact customers before failure, and reduce callbacks.

This MVP stays informational only. It does not control the door, adjust springs, modify opener force, or interfere with safety sensors.

## 1. Architecture Overview

### MVP architecture

1. `Phase 1 analysis`
   - prerecorded video with audio
   - local Python analysis
   - outputs annotated video + JSON
2. `SpringSight API`
   - register device
   - upload analysis
   - compute Door Health Score + Callback Risk Score
   - create callback-prevention alerts
3. `GarageGuard AI dashboards`
   - company dashboard for installers
   - homeowner informational view

### Core system flow

1. Technician or analyst runs the Python monitor script on a recorded door cycle.
2. Video tracking measures left/right lift symmetry, twist, and jerk.
3. Audio analysis detects popping, screeching, grinding, banging, and hard landing.
4. Multimodal fusion computes:
   - Door Health Score
   - Callback Risk Score
   - trend direction
   - alert severity
   - recommended action
5. Installer company dashboard prioritizes the highest callback-risk doors first.

## 2. Tech Stack

### Frontend

- Next.js App Router
- React
- Tailwind CSS

### Backend

- Next.js API routes
- Supabase REST persistence with Redis/in-memory fallback
- local/S3-compatible storage already present for uploaded assets
- webhook notifications for company alerts

### Analysis

- Python
- OpenCV
- NumPy
- SciPy
- librosa

## 3. File Structure

```text
app/
  api/springsight/
    devices/register/route.ts
    devices/[id]/route.ts
    analyses/upload/route.ts
    alerts/route.ts
    alerts/[id]/read/route.ts
    dashboard/route.ts
  springsight/
    page.tsx
    company/page.tsx
    homeowner/page.tsx
    live/page.tsx

components/
  SpringSightCompanyDashboard.tsx
  SpringSightHomeownerPanel.tsx
  SpringSightLiveMvpSetup.tsx

lib/
  springsight-alert-notify.ts
  springsight-demo.ts
  springsight-presenters.ts
  springsight-scoring.ts
  springsight-store.ts
  supabase-rest.ts
supabase/
  migrations/
    20260401_springsight_monitor.sql

ml/
  springsight/
    audio_analysis.py
    fusion.py
    live_monitor.py
    video_analysis.py
  scripts/
    springsight_live_monitor.py
    springsight_monitor_analyze.py
  examples/
    springsight-analysis.example.json
    springsight-live-config.example.json
```

## 4. Hardware BOM

Recommended Phase 3 pilot BOM:

| Component | Example | Approx. unit cost | Why |
| --- | --- | --- | --- |
| Compute | Raspberry Pi 5 4GB | about $70 | enough headroom for capture, upload relay, and lightweight local preprocessing |
| Camera | Raspberry Pi Camera Module 3 Wide | about $35 | 120° field of view makes bottom-corner tracking easier in tight garages |
| Microphone | ReSpeaker 2-Mics Pi HAT | about $14 | simple Pi-compatible audio capture for popping, grinding, and landing events |
| Power | Official Raspberry Pi USB-C power supply | about $15 | stable power for always-on deployment |
| Case | Official Raspberry Pi 5 case | about $10 | cooling and protection for technician installs |
| Storage | 64GB microSD | about $10 to $15 | estimated commodity pricing for logs, OS, and temporary capture files |
| Mounting | bracket + screws + adhesive anchors | about $10 to $20 | estimated install-kit cost depending on the surface and enclosure style |

Estimated pilot-device total:

- about `$164` to `$179` per unit before tax and shipping

Notes:

- The `microSD` and `mounting` lines are estimated from current commodity pricing rather than a single official SKU.
- If install simplicity matters more than a separate mic, a USB webcam with built-in microphones is a valid pilot alternative.

### Technician install steps

1. Mount the camera high enough to view the full door travel and both bottom corners.
2. Keep the lens angled square to the door to reduce tracking distortion.
3. Mount the microphone away from the opener motor housing when possible to reduce false noise dominance.
4. Secure the Pi enclosure on the wall or ceiling near power, not on moving hardware.
5. Route power and camera/mic wiring away from tracks, springs, and pinch points.
6. Run one guided open/close cycle to confirm:
   - both bottom corners stay visible
   - audio is clear enough to capture pops, screeches, and hard landings
   - the device reports to the correct installer company and property

## 5. Python MVP

### Video analysis

Implemented in [video_analysis.py](c:/Users/Administrator/Downloads/New%20folder/garage-door-ai/ml/springsight/video_analysis.py).

Outputs:

- max vertical difference
- normalized lift asymmetry
- twist severity
- jerk score
- smoothness score
- variance score
- top-anchor slope
- max slope deviation
- inferred lower-edge skew
- annotated video

Tracking strategy:

- top-left and top-right anchor clusters are tracked first
- this maps to top roller visibility when available and degrades to other top-door anchor features when rollers are not visible
- a healthy baseline JSON can be supplied to compare current slope against prior normal motion
- when lower rollers are not visible, lower-edge skew is inferred from the top anchor geometry

### Audio analysis

Implemented in [audio_analysis.py](c:/Users/Administrator/Downloads/New%20folder/garage-door-ai/ml/springsight/audio_analysis.py).

Detects:

- popping
- screeching
- grinding
- banging
- hard landing

Outputs:

- timestamps
- sound types
- severity scores

### Multimodal fusion

Implemented in [fusion.py](c:/Users/Administrator/Downloads/New%20folder/garage-door-ai/ml/springsight/fusion.py).

Combines video + audio into:

- Door Health Score
- Callback Risk Score
- homeowner status
- company alert severity
- recommended action

## 6. Backend Code

### Device model

Each monitor record is tied to:

- installer company
- technician
- customer
- property

For production relational storage, use:

- [20260401_springsight_monitor.sql](c:/Users/Administrator/Downloads/New%20folder/garage-door-ai/supabase/migrations/20260401_springsight_monitor.sql)

### Callback prevention logic

The scoring layer considers:

- worsening health trend
- repeated abnormal sounds
- uneven lift severity
- hard landing events
- frequency of unresolved alerts

### API endpoints

- `POST /api/springsight/devices/register`
- `POST /api/springsight/analyses/upload`
- `GET /api/springsight/dashboard?companyId=...`
- `GET /api/springsight/alerts?companyId=...`
- `POST /api/springsight/alerts/:id/read?companyId=...`
- `GET /api/springsight/devices/:id`

## 7. Frontend Components

### Company dashboard

Company view includes:

- all monitored doors/devices
- Door Health Score
- Callback Risk Score
- latest alert
- trend direction
- recommended action
- filters for:
  - all
  - warning
  - urgent
  - high callback risk
  - unread

### Homeowner view

Homeowner view includes:

- current status
- simple explanation
- recent alerts
- safe wording only

## 8. Setup Instructions

### Frontend/backend

```bash
npm install
npm run dev
```

Open:

- `/springsight`
- `/springsight/company`
- `/springsight/homeowner?device=ssm_demo_002`
- `/springsight/live`

### Python analysis

```bash
python -m venv ml/.venv
ml/.venv/Scripts/activate
pip install --upgrade pip
pip install -r ml/requirements.txt
python ml/scripts/springsight_monitor_analyze.py --video path/to/door-cycle.mp4
```

Baseline-guided run:

```bash
python ml/scripts/springsight_monitor_analyze.py --video path/to/current-cycle.mp4 --baseline-json path/to/healthy-baseline.json
```

Live MVP flow:

```bash
python ml/scripts/springsight_live_monitor.py --config ml/configs/springsight-live.json --device-id <device-id> --api-base-url http://localhost:3000 --camera-source 0 --select-roi --capture-baseline --write-config
python ml/scripts/springsight_live_monitor.py --config ml/configs/springsight-live.json --run-once
```

Generated outputs:

- annotated video
- JSON file with API upload payload
- live capture clips and baseline JSON in `ml/output/live/<device-id>`

### Upload analysis result

POST the `apiUploadPayload` block from the generated JSON to:

```text
/api/springsight/analyses/upload
```

## 9. JSON Examples

See:

- [springsight-analysis.example.json](c:/Users/Administrator/Downloads/New%20folder/garage-door-ai/ml/examples/springsight-analysis.example.json)

## 10. Roadmap To Production

### Near term

1. Replace demo company data with real auth + account scoping.
2. Store analysis history in Postgres or Supabase.
3. Add signed media URLs and background jobs for analysis ingestion.
4. Expand webhook notifications into Slack, email, or CRM-specific templates.

### Hardware path

1. Validate camera and mic placement with 20 to 50 pilot doors.
2. Move from the laptop/webcam live MVP to a dedicated on-site device.
3. Build Raspberry Pi enclosure and technician install SOP.
4. Add automatic health trend updates per property.

### Safety and compliance

1. Keep the UX informational only.
2. Keep all copy free of repair instructions.
3. Escalate to service recommendations, not self-service adjustments.
