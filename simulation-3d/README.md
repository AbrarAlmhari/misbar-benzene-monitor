# MISBAR 3D walkthrough

An interactive 3D model that explains how MISBAR works in a real plant, step by step: the paint plant and its activated-carbon filter, carbon roll-up, benzene leaving the stack, the people exposed downwind, the P0/P1 sampling points, the KAUST laser sensor, the 4G gateway and the MISBAR dashboard. Captions are bilingual (Arabic and English).

Built with React, Three.js (react-three-fiber, drei, postprocessing) and Vite.

## Run locally

Requires Node.js 20.19+ or 22.12+.

```bash
cd simulation-3d
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/
```

## Scenarios

| URL | What it shows |
|---|---|
| `/` | The full walkthrough of the system |
| `/?scenario=a` | **The people:** what leaves the stack reaches the yard crew and the homes downwind |
| `/?scenario=b` | **The permit:** a once-a-year stack test passes while the filter rolls up weeks later |

Details and the facts to check before presenting: [SCENARIOS.md](SCENARIOS.md). The original design brief: [SIMULATION_SPEC.md](SIMULATION_SPEC.md).

## Recording videos and screenshots

The scripts drive the app frame by frame with Playwright and encode with ffmpeg, so the output is smooth regardless of machine speed.

```bash
npx playwright install chromium
node scripts/record.mjs --scale=1              # 1080p walkthrough → video/
node scripts/record.mjs --scenario=a --scale=1 # scenario A
node scripts/shots.mjs --scenario=a --size=1366 # screenshots → shots/
```

`video/`, `shots/` and `dist/` are not committed. The finished recordings are attached to the repository's releases.

## Accuracy notes

- The city (Second Industrial City, Dammam) is real; the plant, people, distances and permit values are illustrative.
- The laser bench is an illustrative model of a published research setup, not the actual device.
- Health effects are described in general terms (no smell at these levels; headaches and dizziness at high levels; repeated exposure raises leukaemia risk); the symptoms shown are a dramatisation, not modelled doses.
