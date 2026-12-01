<div align="center">

<img src="docs/logo.png" alt="MISBAR logo" width="140">

# MISBAR · مِسبار

**Continuous verification that industrial air-treatment units are not emitting benzene.**

An Arabic-first monitoring platform that compares benzene before and after a plant's air-treatment unit every five minutes, gives a clear verdict every hour, opens and tracks cases automatically, and uses machine learning trained on real EPA data to warn hours before benzene spikes.

![Python](https://img.shields.io/badge/python-3.11%2B-0E6B7A)
![Frontend](https://img.shields.io/badge/frontend-vanilla%20JS-0B2233)
![Tests](https://img.shields.io/badge/tests-113%20checks-2E7D4F)
![License](https://img.shields.io/badge/license-MIT-46545E)

[العربية](README_AR.md) · [3D walkthrough](#3d-walkthrough) · [Screenshots](#screenshots) · [Quick start](#quick-start) · [AI results](#ai-results-real-epa-data) · [Limitations](#limitations)

<img src="docs/screenshots/overview.jpg" alt="MISBAR overview dashboard" width="900">

</div>

---

## The problem

Factories that use solvents (paint, printing, furniture) run their exhaust through activated-carbon units. Once the carbon saturates, the unit can **release more benzene than it takes in** (roll-up). The current compliance test measures *total* VOCs, often once a year, so a unit that still removes toluene well can pass while it emits benzene, a carcinogen with no smell at these levels.

Workers on the site and residents downwind are exposed first, and community organisations have no independent way to see what leaves the stack.

## The solution

MISBAR samples the air **before (P0) and after (P1)** the treatment unit every 5 minutes and reads both with a laser absorption sensor developed at KAUST, which can separate benzene from a much larger toluene background. The readings flow into a platform built for a non-profit operator (ETMA, an environmental association in Saudi Arabia's Eastern Province) and the participating plants.

```mermaid
flowchart LR
    A[P0 / P1 air samples<br/>every 5 min] --> B[KAUST laser sensor<br/>benzene · toluene]
    B --> C[4G gateway]
    C --> D[MISBAR engine<br/>hourly verdict]
    D --> E[AI layer<br/>forecast · anomalies · carbon life]
    D --> F[Automatic case<br/>SMS · call · beacon]
    F --> G[Plant + ETMA<br/>follow-up to closure]
    G --> H[Reports for the regulator]
```

## 3D walkthrough

An interactive 3D model of a paint plant shows the whole chain: the carbon filter saturating, benzene leaving the stack, the people exposed downwind, the P0/P1 sampling lines, the KAUST laser cell, the 4G gateway and the MISBAR dashboard.

<p align="center"><img src="docs/3d-walkthrough.gif" alt="MISBAR 3D walkthrough preview" width="720"></p>

- **Try it in the browser:** [full walkthrough](https://<your-username>.github.io/misbar-benzene-monitor/) · [scenario A: the people around the plant](https://<your-username>.github.io/misbar-benzene-monitor/?scenario=a) · [scenario B: what the stack test misses](https://<your-username>.github.io/misbar-benzene-monitor/?scenario=b)
- **Full recordings (1080p):** in the [releases](../../releases)
- **Source:** [`simulation-3d/`](simulation-3d) (React, Three.js, Vite)

The plant, people and distances in the model are illustrative; the setting (Second Industrial City, Dammam) is real.

## Features

**Verification engine**
- Hourly colour verdict (green, early warning, red case, emergency, inconclusive, maintenance) with the reason in plain Arabic.
- Five-step decision chain shown for every hour: reading quality, "did the unit add benzene?" (z-test against sensor noise), removal efficiency, stack permit limit, repetition.
- Side-by-side contrast with what a totals (FID) test would report for the same hour.

**Case management**
- Cases open automatically on red or emergency, with SLAs: acknowledge within 1 hour (or escalate to the plant manager), act within 24 hours, 24 hours of clean readings to verify, regulator-ready after 72 hours.
- Simulated SMS, automated call and on-site beacon alerts, all logged.
- Monthly reports, incident reports and warning-notice drafts as printable pages or PDF.

**AI layer**
- 3, 6 and 12-hour benzene spike forecast with calibrated alarm thresholds and the drivers behind each prediction.
- Anomaly detection grouped into possible pollution (spikes, drift, ratio shifts, unusual patterns) and data or device problems (missing data, frozen readings, exact-zero runs).
- Yoon–Nelson breakthrough model that estimates the hours left before the carbon needs changing.
- Root cause and recommendations, "what if?" scenarios, inspection priorities across plants.
- Arabic assistant (Groq LLM, optional) that answers from the platform's own data and generates PDFs.

**Platform**
- Five roles with server-enforced permissions: system admin, ETMA coordinator, auditor, plant manager, environmental engineer.
- Arabic RTL interface that works on desktop, tablet and phone, with a guided tour per role.
- Full audit log, communications log and facility onboarding with approval workflow.

## Screenshots

| Single-facility view | Monitoring station (real EPA data) |
|---|---|
| ![Facility view](docs/screenshots/facility-view.jpg) | ![Monitoring station](docs/screenshots/monitoring-station.jpg) |
| **Model performance and validation** | **Live simulation: from green to a case** |
| ![Model validation](docs/screenshots/model-validation.jpg) | ![Live simulation](docs/screenshots/live-simulation.jpg) |
| **Case with SLA deadlines** | **MISBAR assistant** |
| ![Case detail](docs/screenshots/case-detail.jpg) | ![Assistant](docs/screenshots/assistant.jpg) |

<p align="center"><img src="docs/screenshots/mobile.jpg" alt="Mobile view" width="260"><br><sub>Phone layout</sub></p>

## AI results (real EPA data)

The forecasting and anomaly models are trained on **14,287 real hourly readings** from the EPA AirData site in Deer Park, Houston (next to a petrochemical complex): trained on all of 2024 and tested on all of 2025, which the models never saw.

| Spike forecast (2025) | MISBAR AI | Baseline (benzene now) |
|---|---|---|
| New spike within 3 h (ROC-AUC) | **0.871** | 0.846 |
| Within 6 h | **0.816** | 0.797 |
| Within 12 h | **0.777** | 0.733 |
| 6-hour benzene forecast error (MAE) | **0.20 ppb** | 0.31 ppb |

Hour-by-hour replay of 2025 (93 real spike episodes, same warning time for every method):

| | Episodes warned before onset | Median lead | False warnings / week |
|---|---|---|---|
| MISBAR AI | **85%** | 5 h | **3.5** |
| Baseline | 82% | 6 h | 4.2 |
| Random | 67% | — | — |

Anomaly detection, 40 injected anomalies of each type in real 2025 data: MISBAR caught 70–100% per type, against 0–40% for a fixed threshold. All numbers are reproducible from `ai_results/` and the scripts below.

## Quick start

Requires Python 3.11 or newer.

```bash
git clone https://github.com/<your-username>/misbar-benzene-monitor.git
cd misbar-benzene-monitor
```

**Windows:** double-click `run_windows.bat`.
**macOS / Linux:** `./run_mac_linux.sh`

The script creates a virtual environment, installs `requirements.txt`, seeds a demo database with about 18 days of history and opens <http://127.0.0.1:8000>. To reset the demo, delete `data/misbar.db`.

The assistant's free-text questions need a Groq API key: copy `.env.example` to `.env` and set `GROQ_API_KEY`. Without it, the quick actions and PDF reports still work.

### Demo accounts

| Email | Password | Role |
|---|---|---|
| admin@misbar.sa | Misbar@2026 | System admin |
| etma@misbar.sa | Etma@2026 | ETMA coordinator |
| engineer@f1.sa | Engineer@2026 | Environmental engineer, facility A |
| manager@f1.sa | Manager@2026 | Plant manager, facility A |
| auditor@misbar.sa | Audit@2026 | Auditor (read-only) |

These are local demo credentials created by the seed script. Change them before any real deployment.

### Suggested demo

1. Sign in as the **engineer**: the unit is yellow, carbon breakthrough has started, and the AI explains why.
2. Sign in as **admin** → Monitoring station → Operational simulation → press **Advance one day** twice. The unit turns red and a case opens.
3. As the engineer: acknowledge the case, start and finish a carbon change (5,000 lb).
4. As admin, advance one more day: verification completes. As ETMA, close the case and open the incident report.

## Tests

```bash
python tests/test_engine.py   # decision engine (11 tests)
python tests/test_ai.py       # AI models (8 tests)
python tests/smoke_test.py    # full system through the HTTP API (24 checks)
python tests/test_chat.py     # assistant, offline (70 checks)
```

Retrain and re-evaluate the models:

```bash
python -m misbar_ai.forecast      # train on 2024, test on 2025, save the model
python -m misbar_ai.anomaly       # anomaly detector and injected-anomaly test
python -m misbar_ai.replay_2025   # hour-by-hour replay of 2025
```

## Tech stack

| Layer | Choice |
|---|---|
| Server | Python standard library (`http.server`), SQLite |
| AI | scikit-learn (gradient boosting, isolation forest), NumPy, pandas, Yoon–Nelson model |
| Assistant | Groq API with tool calling, ReportLab for Arabic PDFs |
| Frontend | Vanilla JavaScript, hand-built SVG charts, no build step |
| 3D walkthrough | React, Three.js (react-three-fiber), Vite |
| Deployment | `render.yaml` blueprint for Render |

## Project structure

```
server.py              HTTP server and REST API (/api/...)
static/                Web interface: app.js, style.css, assistant drawer, guided tour
misbar_core/           Live engine, database, simulated device MSB-001
misbar_ai/             Decision engine, forecasting, anomaly detection, Yoon–Nelson,
                       root cause, what-if, replay, AI API scenarios
misbar_chat/           Assistant: persona, tools, LLM client, PDF builder
models/                Trained models (forecast_epa.joblib, anomaly_epa.joblib)
ai_data/               Real EPA hourly data, 2024 and 2025
ai_results/            Evaluation results (JSON)
research/              Original research scripts, kept for reproducibility
knowledge/             Reference library used by the assistant
tests/                 Engine, AI, smoke and assistant tests
simulation-3d/         Interactive 3D walkthrough (React, Three.js, Vite), published with GitHub Pages
```

More detail: [README_AR.md](README_AR.md) (Arabic), [AI_API_CONTRACT.md](AI_API_CONTRACT.md), [CHATBOT_AR.md](CHATBOT_AR.md).

## Limitations

- **Device readings in the demo are simulated.** No public dataset exists for benzene before and after a treatment unit inside a plant, so device MSB-001 runs a simulation through the real engine. The decision rules and thresholds are based on published sources.
- **The AI is validated on outdoor air.** The EPA station proves the method works on real benzene readings; accuracy inside a plant still has to be shown in a field trial.
- SMS, automated calls and beacons are simulated and logged, not sent.
- Warning notices are drafts for ETMA review. MISBAR is not a regulator.

## Acknowledgements

- Laser absorption sensor concept: KAUST research on mid-infrared BTEX detection.
- Air quality data: U.S. EPA AirData, site 48-201-1039 (Houston Deer Park #2).
- Built for Givathon 2026 (KFUPM), technology track, for the non-profit sector.

## License

[MIT](LICENSE)
