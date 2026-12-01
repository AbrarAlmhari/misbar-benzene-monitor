# MISBAR 3D Walkthrough — Build Spec

This is the single source of truth for the 3D walkthrough. `steps.json` holds the exact
step order, captions (Arabic + English) and readings. Use its text word for word.

## 1. What we are building

A browser-based, click-through 3D simulation for a hackathon pitch. A presenter talks
over it and presses **Next** (or a wireless clicker) to move through 19 steps:
paint plant → P0 → PCO unit → P1 → extra stage → P2 → laser BTEX sensor → MISBAR verdict
→ plume to the village → ETMA office → laptop → MISBAR dashboard (placeholder).

There is no real hardware. Every device is an illustrative model and is labelled as one.
The two hardware devices are the stars and must be detailed and recognisable:
**(1) the PCO air-treatment unit** and **(2) the KAUST laser BTEX sensor**.

## 2. Non-negotiable rules

- Runs **offline** on a Windows laptop after one `npm install` + `npm run build`. No CDN, no
  remote fonts, no external API. Bundle every asset.
- Badge always visible: “Simulation — illustrative models, no physical device connected /
  محاكاة توضيحية — نماذج تخيلية ولا يوجد جهاز فعلي متصل”.
- Never claim the KAUST device is connected, owned or endorsed. No KAUST, Aramco or ETMA
  logos — text names only. ETMA's name appears as text.
- Never show the words “safe”, “certified” or “KAUST connected”. Below the detection limit is
  “Below detection limit — inconclusive / أقل من حد الكشف — غير حاسم”.
- All numbers come from `steps.json` (simulated teaching values).
- No AI/tool attribution anywhere (code comments, README, commit messages, UI).
- If the folder is a git repo: commit locally on a feature branch only; never `git push`.

## 3. Tech stack

- Vite + React + TypeScript
- three, @react-three/fiber, @react-three/drei, @react-three/postprocessing (bloom only)
- Camera moves: drei `CameraControls` with `setLookAt(..., true)` transitions (or GSAP)
- Font: `@fontsource/ibm-plex-sans-arabic` (covers Arabic + Latin, bundled offline)
- UI (captions, buttons, readings, cards) is HTML/CSS over the canvas, so Arabic renders RTL
  correctly. Do not render Arabic as 3D text.
- Playwright (dev dependency) for screenshots and the backup video.
- All geometry built in code from primitives (boxes, cylinders, tori, extrusions, instanced
  meshes). Optional CC0 low-poly models (Kenney / Poly Pizza) for people, palms and cars only,
  saved under `public/models` with their licence file.

## 4. Look and feel

- Stylised, clean, slightly simplified, like an architectural visualisation. Not photo-real,
  not cartoonish. Soft shadows, warm late-afternoon light, light haze.
- Setting: Eastern Province industrial area. Sand-toned ground, low white/beige buildings,
  a few palms, a road.
- UI palette (matches the MISBAR app spec): ivory panels `#FAF8F2`, dark green `#1F4D3A`,
  calm green `#4F8A6B`, text `#1E2420`, alert red only for concern states `#C8372D`,
  amber for “review” `#D98E04`.
- Gas colour code used everywhere (particles, bars, legend):
  toluene **blue** `#2F7DE1` · benzene **red** `#E5484D` · clean air (CO₂ + H₂O) **white** `#F2F2F2`
  · ethylbenzene violet `#B565D9` · m-xylene green `#3FAE5A` · o-xylene dark grey `#333` · p-xylene amber `#E0A030`
  (the BTEX colours mirror the paper's figure legend).
- Light effects: UV lamps violet `#8B5CF6` with bloom; infrared laser beam drawn **orange**
  `#FF7A1A` with a small note “infrared is invisible — shown in colour”; the 670 nm alignment
  laser drawn **red** `#FF2D2D`.
- Particles: instanced small spheres (≤ 3,000 total on screen). Toluene and benzene may also be
  shown as tiny ring-shaped molecules in close-ups (benzene = hexagon ring; toluene = ring +
  one stub for CH₃).

## 5. World layout (metres; not to scale — show a small “not to scale” note)

Origin = centre of the PCO skid. +x = air-flow direction. Wind blows toward +x +z.

| Object | Position / size |
|---|---|
| Paint plant building | x −70…−25, z −20…20, height 10, saw-tooth roof |
| Toluene storage tank (horizontal, white, flame symbol) | (−80, 0, 28) |
| Main exhaust duct (rectangular, galvanised) | from plant roof (−25, 9, 0) down to (−12, 2, 0) then along +x |
| **P0 port** | on the duct at x = −8 |
| **PCO unit (hero #1)** | x −5…5, on a steel skid |
| **P1 port** | on the outlet duct at x = 8 |
| Extra stage: activated-carbon vessel (vertical cylinder) | x 12…17 |
| **P2 port** | x = 20 |
| Exhaust fan + stack (25 m) | x = 25 |
| Analyser shelter (small cabin) with **KAUST sensor (hero #2)** | (6, 0, −14) |
| Sample tubes P0/P1/P2 → shelter | thin stainless lines on low supports |
| Village (12–20 low houses, palms, small mosque) | x 200…300, z 140…230 |
| Community monitoring station + 10 m weather mast | (190, 0, 130) |
| ETMA office (two-storey building, sign “ETMA”) | (320, 0, 110) |

## 6. Hero device #1 — the PCO unit (illustrative, duct-mounted)

Make it look like a real industrial module, the most detailed object outside the sensor.

**Exterior**
- Stainless-steel rectangular housing, about 6 m long × 2 m wide × 2 m high, on a painted steel
  skid with bolts. Pyramid-shaped transitions at both ends join the round/rectangular ducts.
- Three hinged access doors on the front, each with a small viewing window that glows violet.
- Control cabinet on the side: small HMI screen (“UV LAMPS 12/12 ON”, “Lamp hours 1,240 h”,
  “ΔP 180 Pa”), green status LEDs, a red emergency-stop button, cable tray to the housing.
- Nameplate text: “PCO Air Treatment Unit — illustrative model”.
- P0 port upstream and P1 port downstream: short stainless tube, a quarter-turn ball valve
  and a yellow tag reading “P0” / “P1”.

**Interior (revealed in step `pco_inside`: front panel fades to 10% opacity, or a clean cutaway)**
In flow order:
1. Pre-filter panel (grey mesh).
2. Three alternating banks: a row of UV-A lamp tubes (12 tubes total, ~365 nm, glowing violet
   with bloom, white end caps) then a TiO₂-coated honeycomb panel (white/off-white, visible
   hexagonal cells — use an instanced hex grid or a normal map).
3. Outlet plenum.
- Particles: blue toluene enters; after each honeycomb most become white (CO₂ + water).
- Step `byproduct`: a “catalyst ageing” gauge animates fresh → worn and the share of particles
  turning **red** after the honeycomb rises from ~2% to ~15%. Bonus: a faint yellow-brown
  film appears on the honeycomb as it ages (fouling by intermediates).
- Labels: “Pre-filter”, “UV-A lamps (~365 nm)”, “TiO₂ photocatalyst honeycomb”, “Air in from
  paint plant”, “Air out to next stage”.

**Science line (info card)**: UV light on TiO₂ creates reactive species that oxidise organic
gases; complete oxidation gives CO₂ and water; incomplete oxidation can leave intermediates —
benzene was observed for toluene PCO by Gérardin et al. (2022), not in every unit or condition.

## 7. Hero device #2 — the KAUST laser BTEX sensor (illustrative model of Mhanna et al. 2024, Fig. 2)

Source: Mhanna M., Sy M., Arfaj A., Llamas J., Farooq A., “Highly sensitive and selective
laser-based BTEX sensor for occupational and environmental monitoring”, Applied Optics 63(11),
2892–2899 (2024). Model the published layout; do not copy the paper's figure as an image.

**Housing**: a grey 19-inch-style analyser cabinet inside the analyser shelter. In step
`sensor_overview` its front door swings open to reveal a black optical breadboard (about
60 × 40 cm, M6 hole grid) with the parts below. Add a 3-way selector valve and a small sample
pump on the gas side, plus an exhaust line to a vent.

**Optical parts, laid out like the paper's Fig. 2 (left → right):**
| Part | Look | Facts for its label/card |
|---|---|---|
| Interband cascade laser (DFB-ICL) | small box on a finned heatsink, bottom-left | emits near 3.29 µm (~3040 cm⁻¹), 2 mW, 2 mm collimated beam, wavelength tuned 3039.25–3040.5 cm⁻¹ by a 1 kHz current ramp |
| Plane mirror | round mirror on a kinematic mount at 45° | steers the infrared beam up |
| Alignment laser | small cylinder, top-left, red beam | visible 670 nm laser, co-aligned with the infrared beam for alignment only |
| Flip mirror | mirror on a hinged mount | combines the red and infrared beams |
| **Optical cell** | 5 cm long tube between two mirror mounts; gas inlet and gas exit tubes on the bottom; a small blue pressure sensor | physical length 5 cm |
| Cavity mirrors (×2) | 25.4 mm ZnSe mirrors, slightly yellow tint; only ~8 mm of each is exposed | reflectivity 99.96%, cavity gain ≈ 2,800 → effective path ≈ 139 m |
| Focusing lens | small CaF₂ plano-convex lens | f = 40 mm |
| Photodetector | blue/grey TE-cooled detector with fins, right end | collects the light leaving the cavity |
| PicoScope (data acquisition) | box with a small screen showing a sawtooth ramp | digitises the detector signal |
| Computer | monitor showing “DNN → χ BTEX” | runs the neural network |
- Signal cable from detector → PicoScope → computer (dash-dot red line as in the paper).
- **Off-axis beam**: the beam enters the cell slightly off-centre and traces a circular ring of
  **11 non-overlapping spots** (~7 mm circle) on each mirror. In step `cavity`, animate the
  bounces and light the spots one by one, while a counter rises from “5 cm” to “≈139 m”.
- Step `spectrum`: a floating panel shows six thin coloured absorbance curves over
  3039.25–3040.5 cm⁻¹ that stack into one thick composite curve (use smooth made-up curves; label
  “illustrative curves”).
- Step `dnn`: simplified network diagram: input (spectrum) → 4 hidden layers labelled
  “132 · 64 · 32 · 16 nodes” (draw fewer dots per layer) → 6 outputs; nodes light left to right;
  then six output bars with dashed LOD lines (benzene 11.4, toluene 9.7, ethylbenzene 9.1,
  m-xylene 10.0, o-xylene 15.6, p-xylene 12.9 ppb, at 10 s integration).
- Badge on the cabinet: “Illustrative model of a published research setup — not the actual device”.

## 8. Other places

- **Paint plant** (`factory`): the side wall is cut away. Two or three mixing vessels with
  agitator motors on top (shafts rotate), a drum-filling station, an extraction hood over each
  vessel, ducts merging into the main exhaust. Blue particles rise from open vessels into hoods.
  Outdoor horizontal toluene tank with a flame hazard symbol and the text “TOLUENE”.
- **Extra stage** (`p2`): vertical activated-carbon vessel with inlet/outlet nozzles and the
  label “Extra stage (example): activated carbon”. Red particles stop inside it.
- **Stack and plume** (`village`): a soft, semi-transparent particle plume from the stack that
  bends with the wind toward the village.
- **Community monitoring station**: a white shelter with an inlet on the roof, solar panel, a
  10 m mast with cup anemometer (spins) and wind vane (turns), label “Community air station”.
- **ETMA office** (`etma`): two-storey building with a sign “ETMA”. The interior is a
  small office: desk, chair, a staff figure, a plant, a wall screen, and a laptop whose screen
  shows the MISBAR placeholder logo and a pulsing “Open MISBAR / افتح مِسبار” button.
- **Placeholder MISBAR logo**: a dark-green circle with a white probe/beam glyph and the text
  “مِسبار | MISBAR”. Keep it in one SVG file so the team can swap in the real logo.

## 9. UI

- **Top bar**: placeholder logo; chapter name; progress dots (one per step, current filled);
  “07 / 18” counter; the simulation badge.
- **Caption panel (bottom centre, ivory, rounded)**: step title in both languages; Arabic
  caption (RTL, 20–22 px) above the English caption (17–18 px). Fade between steps.
- **Navigation (bottom right)**: large **Back** and **Next** buttons. Keys: → / Space / PageDown =
  next; ← / PageUp = back (presentation clickers send PageUp/PageDown). Home = step 0.
- **Readings panel (right)**: appears on steps with `show_readings`. One row per point with
  toluene and benzene bars, values in ppb, the benzene LOD as a dashed line, and status chips:
  “Possible increase — review / زيادة محتملة — تستدعي المراجعة” (amber),
  “Below detection limit — inconclusive / أقل من حد الكشف — غير حاسم” (grey).
- **Hotspots**: small pulsing dots on objects listed in the step's `hotspots`; click → a small
  bilingual card.
- **Free look**: dragging orbits the camera at any step; pressing Next/Back snaps to the next
  camera view. A small “Reset view” button.
- **Quality toggle** (top right, small): High (bloom + shadows) / Low (no bloom, no shadows,
  fewer particles). Default: High; auto-switch to Low if the frame rate stays < 30 fps for 3 s.
- URL params: `?step=N` opens a step directly; `?autoplay=1` advances every 7 s (for the
  backup video and a booth loop); `?quality=low`.

## 10. Hand-over to the dashboard

- `src/config.ts`: `DASHBOARD_URL` (default `/dashboard/index.html`, the placeholder).
  Later the team sets it to `http://localhost:8501/?embed=true` (Streamlit).
- Step `laptop`: clicking the laptop or pressing Next → camera flies into the laptop screen
  (~1.5 s) → white fade → full-window iframe of `DASHBOARD_URL` with `&scenario=byproduct&step=result`
  appended → a floating “Back to walkthrough / العودة للجولة” button closes it and returns
  to step 17. If the iframe fails to load within 4 s, show a button that opens the URL in a new tab.
- **Placeholder dashboard** (`public/dashboard/index.html`, plain HTML/CSS/JS, no CDN): light
  ivory layout in the MISBAR palette, Arabic-first with English. Top banner: “Placeholder —
  the final dashboard is being built by the team / نسخة مؤقتة”. Show: scenario name; P0/P1/P2
  readings from the same numbers as `steps.json`; status “Possible increase — review”; four
  cards: Forecasting (a small static line chart drawn with inline SVG), Anomaly detection
  (“1 drift suspect”), Evidence report (a disabled “Download report” button), Incident
  management (one open incident: “Benzene increase at P1 — assigned to ETMA reviewer”).

## 11. Project structure

```
misbar-3d/
  index.html
  package.json
  src/
    main.tsx, App.tsx, config.ts
    data/steps.json            (copied from this brief)
    scene/World.tsx, Ground.tsx, Factory.tsx, Duct.tsx, PcoUnit.tsx, CarbonStage.tsx,
          Stack.tsx, AnalyserShelter.tsx, LaserSensor.tsx, Village.tsx, CommunityStation.tsx,
          EtmaOffice.tsx, Particles.tsx, Labels.tsx
    ui/TopBar.tsx, CaptionPanel.tsx, NavButtons.tsx, ReadingsPanel.tsx, Hotspot.tsx,
       DashboardOverlay.tsx, QualityToggle.tsx
    camera/cameraViews.ts      (one entry per step id)
  public/dashboard/index.html  (placeholder dashboard)
  public/logo/misbar-placeholder.svg
  scripts/shots.mjs            (Playwright: screenshot every step → shots/step-NN.png)
  scripts/record.mjs           (Playwright: record autoplay video → backup/walkthrough.webm)
  start_demo.bat               (serves dist/ and opens the browser)
  README.md
```

## 12. Acceptance checks (run before calling a phase done)

1. `npm run build` succeeds; `start_demo.bat` serves `dist/` and opens it; works with Wi-Fi off.
2. `node scripts/shots.mjs` saves one PNG per step (headless Chromium with
   `--use-angle=swiftshader` or `--use-gl=swiftshader`). Open every PNG and check: the step's
   main object is centred and fully visible; no label overlaps another label, the caption panel
   or the readings panel; Arabic reads right-to-left; nothing is cut off at 1366×768 and 1920×1080.
3. Next/Back, arrow keys and PageUp/PageDown move exactly one step; Home returns to step 0.
4. All captions match `steps.json` exactly in both languages.
5. Frame rate ≥ 30 fps on a mid-range laptop in High mode, ≥ 50 in Low mode
   (log FPS in dev mode).
6. The simulation badge is visible on every step; the device badges on both hero devices.
7. Laptop → dashboard → Back works three times in a row without reloading.
