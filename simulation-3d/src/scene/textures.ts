import { CanvasTexture, RepeatWrapping, SRGBColorSpace, type Texture } from 'three'

export const FONT = 'Tajawal, "IBM Plex Sans Arabic", "Segoe UI", Arial, sans-serif'
export const MONO = 'Consolas, "Cascadia Mono", "Courier New", monospace'

const cache = new Map<string, Texture>()

function make(key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, srgb = true): CanvasTexture {
  const hit = cache.get(key)
  if (hit) return hit as CanvasTexture
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  draw(ctx)
  const t = new CanvasTexture(c)
  if (srgb) t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  cache.set(key, t)
  return t
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

export type TextLine = { text: string; size: number; weight?: number; color?: string; font?: string; align?: CanvasTextAlign }

/** A flat plate with centred text lines. */
export function textPlate(
  key: string,
  w: number,
  h: number,
  lines: TextLine[],
  opts: { bg?: string; border?: string; radius?: number; pad?: number } = {},
) {
  return make('plate:' + key, w, h, (ctx) => {
    const { bg = '#f4f1e8', border, radius = 10, pad = 0 } = opts
    ctx.fillStyle = bg
    roundRect(ctx, pad, pad, w - pad * 2, h - pad * 2, radius)
    ctx.fill()
    if (border) {
      ctx.strokeStyle = border
      ctx.lineWidth = 6
      roundRect(ctx, pad + 6, pad + 6, w - pad * 2 - 12, h - pad * 2 - 12, Math.max(2, radius - 4))
      ctx.stroke()
    }
    const total = lines.reduce((s, l) => s + l.size * 1.3, 0)
    let y = h / 2 - total / 2
    for (const l of lines) {
      ctx.font = `${l.weight ?? 600} ${l.size}px ${l.font ?? FONT}`
      ctx.fillStyle = l.color ?? '#1E2420'
      ctx.textAlign = l.align ?? 'center'
      ctx.textBaseline = 'middle'
      y += l.size * 0.65
      ctx.fillText(l.text, l.align === 'left' ? 40 : w / 2, y)
      y += l.size * 0.65
    }
  })
}

/** TiO2-coated honeycomb face: off-white walls with shaded hexagonal cells. */
export function honeycombTexture() {
  return make('honeycomb', 1024, 1024, (ctx) => {
    ctx.fillStyle = '#f6f3ea'
    ctx.fillRect(0, 0, 1024, 1024)
    const r = 13
    const dx = r * Math.sqrt(3)
    const dy = r * 1.5
    for (let row = -1; row * dy < 1024 + r; row++) {
      for (let col = -1; col * dx < 1024 + r; col++) {
        const cx = col * dx + (row % 2 ? dx / 2 : 0)
        const cy = row * dy
        const g = ctx.createRadialGradient(cx, cy - 2, 1, cx, cy, r)
        g.addColorStop(0, '#9f9a8b')
        g.addColorStop(0.75, '#c8c2b0')
        g.addColorStop(1, '#e3ddcd')
        ctx.fillStyle = g
        ctx.beginPath()
        for (let k = 0; k < 6; k++) {
          const a = (Math.PI / 3) * k + Math.PI / 6
          const rr = r - 2.2
          const px = cx + Math.cos(a) * rr
          const py = cy + Math.sin(a) * rr
          if (k === 0) ctx.moveTo(px, py)
          else ctx.lineTo(px, py)
        }
        ctx.closePath()
        ctx.fill()
      }
    }
  })
}

/** Pre-filter mesh: grey woven grid on transparent background. */
export function meshTexture() {
  const t = make('mesh', 256, 256, (ctx) => {
    ctx.clearRect(0, 0, 256, 256)
    ctx.strokeStyle = 'rgba(120,124,128,1)'
    ctx.lineWidth = 3
    for (let i = 0; i <= 256; i += 16) {
      ctx.beginPath()
      ctx.moveTo(i, 0)
      ctx.lineTo(i, 256)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(0, i)
      ctx.lineTo(256, i)
      ctx.stroke()
    }
  })
  t.wrapS = t.wrapT = RepeatWrapping
  t.repeat.set(6, 6)
  return t
}

/** Black optical breadboard with an M6 hole grid at 25 mm pitch (600 x 400 mm). */
export function breadboardTexture() {
  return make('breadboard', 1200, 800, (ctx) => {
    ctx.fillStyle = '#1b1d20'
    ctx.fillRect(0, 0, 1200, 800)
    for (let x = 25; x < 1200; x += 50) {
      for (let y = 25; y < 800; y += 50) {
        ctx.fillStyle = '#3a3e44'
        ctx.beginPath()
        ctx.arc(x, y, 8, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#050607'
        ctx.beginPath()
        ctx.arc(x, y, 6, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  })
}

/** Grid / tread plate for floors. */
export function floorTexture() {
  const t = make('floor', 256, 256, (ctx) => {
    ctx.fillStyle = '#a7a59e'
    ctx.fillRect(0, 0, 256, 256)
    ctx.strokeStyle = 'rgba(0,0,0,0.12)'
    ctx.lineWidth = 2
    ctx.strokeRect(0, 0, 256, 256)
  })
  t.wrapS = t.wrapT = RepeatWrapping
  return t
}

/** PCO control cabinet HMI screen. */
export function hmiTexture() {
  return make('hmi', 512, 320, (ctx) => {
    ctx.fillStyle = '#0d1f1a'
    ctx.fillRect(0, 0, 512, 320)
    ctx.fillStyle = '#0E2A3B'
    ctx.fillRect(0, 0, 512, 52)
    ctx.font = `700 28px ${FONT}`
    ctx.fillStyle = '#eaf5ee'
    ctx.textBaseline = 'middle'
    ctx.fillText('PCO-01  STATUS', 18, 27)
    ctx.font = `700 40px ${MONO}`
    ctx.fillStyle = '#7CFFB0'
    ctx.fillText('UV LAMPS 12/12 ON', 18, 102)
    ctx.font = `600 34px ${MONO}`
    ctx.fillStyle = '#e8f0ec'
    ctx.fillText('Lamp hours 1,240 h', 18, 166)
    ctx.fillText('ΔP 180 Pa', 18, 222)
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = '#9b7bff'
      ctx.fillRect(18 + i * 40, 268, 30, 26)
    }
  })
}

/** Yellow sampling-port tag. */
export function tagTexture(text: string) {
  return make('tag:' + text, 256, 160, (ctx) => {
    ctx.fillStyle = '#F2C230'
    roundRect(ctx, 0, 0, 256, 160, 22)
    ctx.fill()
    ctx.strokeStyle = '#1E2420'
    ctx.lineWidth = 6
    roundRect(ctx, 10, 10, 236, 140, 16)
    ctx.stroke()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(40, 80, 12, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#1E2420'
    ctx.font = `700 92px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, 146, 86)
  })
}

/** UV warning sticker. */
export function uvWarningTexture() {
  return make('uvwarn', 256, 224, (ctx) => {
    ctx.clearRect(0, 0, 256, 224)
    ctx.fillStyle = '#F2C230'
    ctx.strokeStyle = '#1E2420'
    ctx.lineWidth = 14
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(128, 16)
    ctx.lineTo(244, 212)
    ctx.lineTo(12, 212)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#1E2420'
    ctx.font = `700 64px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('UV', 128, 146)
  })
}

/** PicoScope front display: sawtooth current ramp. */
export function scopeTexture() {
  return make('scope', 512, 300, (ctx) => {
    ctx.fillStyle = '#071018'
    ctx.fillRect(0, 0, 512, 300)
    ctx.strokeStyle = 'rgba(120,170,200,0.18)'
    ctx.lineWidth = 1
    for (let x = 0; x <= 512; x += 51.2) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, 300)
      ctx.stroke()
    }
    for (let y = 0; y <= 300; y += 37.5) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(512, y)
      ctx.stroke()
    }
    ctx.strokeStyle = '#ffd34d'
    ctx.lineWidth = 4
    ctx.beginPath()
    const period = 170
    for (let x = 0; x <= 512; x += 2) {
      const ph = (x % period) / period
      let y = 250 - ph * 190
      // small absorption dips on the ramp
      y += 14 * Math.exp(-(((ph - 0.42) / 0.025) ** 2)) + 9 * Math.exp(-(((ph - 0.66) / 0.03) ** 2))
      if (x === 0) ctx.moveTo(x, y)
      else if (x % period < 2) {
        ctx.lineTo(x, 60)
        ctx.lineTo(x, y)
      } else ctx.lineTo(x, y)
    }
    ctx.stroke()
    ctx.fillStyle = '#9fd3ff'
    ctx.font = `600 22px ${MONO}`
    ctx.fillText('CH A  1 kHz ramp', 12, 26)
  })
}

/** Computer monitor: "DNN -> chi BTEX". */
export function monitorTexture() {
  return make('monitor', 1024, 600, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 600)
    g.addColorStop(0, '#13261f')
    g.addColorStop(1, '#0b1612')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 1024, 600)
    ctx.fillStyle = '#eaf5ee'
    ctx.font = `700 76px ${FONT}`
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'center'
    ctx.fillText('DNN → χ BTEX', 512, 84)
    // tiny network
    const layers = [5, 7, 6, 5, 4, 6]
    const xs = layers.map((_, i) => 110 + i * 120)
    ctx.strokeStyle = 'rgba(143,194,166,0.35)'
    ctx.lineWidth = 1.5
    layers.forEach((n, i) => {
      if (i === layers.length - 1) return
      for (let a = 0; a < n; a++)
        for (let b = 0; b < layers[i + 1]; b++) {
          ctx.beginPath()
          ctx.moveTo(xs[i], 200 + a * (300 / n))
          ctx.lineTo(xs[i + 1], 200 + b * (300 / layers[i + 1]))
          ctx.stroke()
        }
    })
    const cols = ['#E5484D', '#2F7DE1', '#B565D9', '#3FAE5A', '#9a9a9a', '#E0A030']
    layers.forEach((n, i) => {
      for (let a = 0; a < n; a++) {
        ctx.fillStyle = i === layers.length - 1 ? cols[a] : '#8FC2A6'
        ctx.beginPath()
        ctx.arc(xs[i], 200 + a * (300 / n), 11, 0, Math.PI * 2)
        ctx.fill()
      }
    })
    // bars
    const vals = [0.75, 0.9, 0.2, 0.15, 0.12, 0.18]
    vals.forEach((v, i) => {
      ctx.fillStyle = cols[i]
      ctx.fillRect(820 + i * 28, 520 - v * 300, 20, v * 300)
    })
  })
}

/** Rack instrument front with a small readout. */
export function rackTexture(title: string, readout: string) {
  return make('rack:' + title, 768, 96, (ctx) => {
    ctx.fillStyle = '#2b2f33'
    ctx.fillRect(0, 0, 768, 96)
    ctx.fillStyle = '#0a1a14'
    ctx.fillRect(400, 24, 210, 48)
    ctx.fillStyle = '#7CFFB0'
    ctx.font = `600 28px ${MONO}`
    ctx.textBaseline = 'middle'
    ctx.fillText(readout, 414, 49)
    ctx.fillStyle = '#d7dbe0'
    ctx.font = `600 28px ${FONT}`
    ctx.fillText(title, 48, 49)
    ctx.fillStyle = '#3FAE5A'
    ctx.beginPath()
    ctx.arc(680, 48, 10, 0, Math.PI * 2)
    ctx.fill()
  })
}

/** GHS-style flammable pictogram: red diamond with a black flame. */
export function flameDiamondTexture() {
  return make('flame', 256, 256, (ctx) => {
    ctx.clearRect(0, 0, 256, 256)
    ctx.save()
    ctx.translate(128, 128)
    ctx.rotate(Math.PI / 4)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(-82, -82, 164, 164)
    ctx.strokeStyle = '#d4271f'
    ctx.lineWidth = 16
    ctx.strokeRect(-82, -82, 164, 164)
    ctx.restore()
    ctx.fillStyle = '#1E2420'
    ctx.beginPath()
    ctx.moveTo(128, 64)
    ctx.bezierCurveTo(150, 100, 172, 116, 166, 156)
    ctx.bezierCurveTo(162, 182, 144, 192, 128, 192)
    ctx.bezierCurveTo(108, 192, 90, 180, 90, 156)
    ctx.bezierCurveTo(90, 132, 108, 124, 112, 104)
    ctx.bezierCurveTo(120, 118, 124, 126, 126, 138)
    ctx.bezierCurveTo(134, 118, 136, 92, 128, 64)
    ctx.fill()
    ctx.fillRect(84, 196, 88, 8)
  })
}

/** Laptop screen: a mini MISBAR facility dashboard in the style of the real app (placeholder, simulated values). */
export function laptopScreenTexture(logo: HTMLImageElement | null) {
  return make('laptop2:' + (logo ? 'logo' : 'nologo'), 1280, 800, (ctx) => {
    ctx.direction = 'rtl'
    ctx.fillStyle = '#f6f3ec'
    ctx.fillRect(0, 0, 1280, 800)
    // header
    ctx.fillStyle = '#0E2A3B'
    ctx.fillRect(0, 0, 1280, 74)
    if (logo) ctx.drawImage(logo, 1280 - 170, 1, 159, 72)
    ctx.fillStyle = '#D9822B'
    roundRect(ctx, 760, 22, 150, 32, 8)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.font = `700 19px ${FONT}`
    ctx.textAlign = 'center'
    ctx.fillText('بيانات محاكاة', 835, 44)
    ctx.textAlign = 'left'
    ctx.direction = 'ltr'
    ctx.font = `600 18px ${FONT}`
    ctx.fillStyle = '#b9c6d3'
    ctx.fillText('Placeholder · simulated data', 24, 44)
    // alert banner (red)
    ctx.fillStyle = '#fbe3df'
    roundRect(ctx, 24, 92, 1232, 70, 12)
    ctx.fill()
    ctx.fillStyle = '#B23A2F'
    ctx.beginPath()
    ctx.arc(1222, 127, 11, 0, Math.PI * 2)
    ctx.fill()
    ctx.direction = 'rtl'
    ctx.textAlign = 'right'
    ctx.font = `700 28px ${FONT}`
    ctx.fillStyle = '#7a1d16'
    ctx.fillText('أحمر: البنزين بعد الفلتر أعلى من قبله (+45 ppb)', 1196, 136)
    // KPI cards
    const kpis: [string, string, string][] = [
      ['45', 'بنزين P0', '#2A7369'],
      ['90', 'بنزين P1', '#B23A2F'],
      ['179', 'تولوين P0', '#2A7369'],
      ['3', 'تولوين P1', '#2F7DE1'],
    ]
    kpis.forEach(([v, l, c], i) => {
      const x = 1256 - (i + 1) * 300 + 8
      ctx.fillStyle = '#ffffff'
      roundRect(ctx, x, 182, 292, 112, 12)
      ctx.fill()
      ctx.fillStyle = c
      ctx.font = `700 46px ${FONT}`
      ctx.textAlign = 'right'
      ctx.fillText(v, x + 270, 240)
      ctx.fillStyle = '#5d665f'
      ctx.font = `500 21px ${FONT}`
      ctx.fillText(l + ' (ppb)', x + 270, 276)
    })
    // chart
    ctx.fillStyle = '#ffffff'
    roundRect(ctx, 24, 314, 760, 460, 12)
    ctx.fill()
    ctx.strokeStyle = 'rgba(0,0,0,0.08)'
    ctx.lineWidth = 1
    for (let y = 380; y <= 740; y += 90) {
      ctx.beginPath()
      ctx.moveTo(50, y)
      ctx.lineTo(760, y)
      ctx.stroke()
    }
    const line = (col: string, f: (i: number) => number) => {
      ctx.strokeStyle = col
      ctx.lineWidth = 4
      ctx.beginPath()
      for (let i = 0; i <= 40; i++) {
        const x = 54 + i * 17.5
        const y = 740 - f(i) * 4.0
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
    }
    line('#2A7369', (i) => 45 + Math.sin(i * 1.3) * 2.5)
    line('#D9822B', (i) => (i < 26 ? 4 + Math.sin(i * 0.9) * 1.5 : 4 + Math.min(86, (i - 25) * 7)))
    ctx.fillStyle = 'rgba(200,55,45,0.10)'
    ctx.fillRect(54 + 34 * 17.5, 330, 6 * 17.5, 410)
    ctx.direction = 'rtl'
    ctx.textAlign = 'right'
    ctx.fillStyle = '#0E2A3B'
    ctx.font = `700 22px ${FONT}`
    ctx.fillText('بنزين قبل (P0) وبعد (P1)', 760, 352)
    // four steps
    ctx.fillStyle = '#ffffff'
    roundRect(ctx, 804, 314, 452, 460, 12)
    ctx.fill()
    ctx.fillStyle = '#0E2A3B'
    ctx.font = `700 24px ${FONT}`
    ctx.fillText('خطوات التحليل', 1232, 352)
    const steps: [string, string, string][] = [
      ['الجودة', 'صالحة', '#2e8b57'],
      ['المقارنة', '+45 > 8.3', '#B23A2F'],
      ['التفسير', 'تحول 0.256', '#d98e04'],
      ['التكرار', '3/3 أحمر', '#B23A2F'],
    ]
    steps.forEach(([t, v, c], i) => {
      const y = 380 + i * 96
      ctx.fillStyle = '#f4f1ea'
      roundRect(ctx, 824, y, 412, 80, 10)
      ctx.fill()
      ctx.fillStyle = '#0E2A3B'
      ctx.beginPath()
      ctx.arc(1206, y + 40, 18, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#fff'
      ctx.textAlign = 'center'
      ctx.font = `700 20px ${FONT}`
      ctx.fillText(String(i + 1), 1206, y + 47)
      ctx.textAlign = 'right'
      ctx.fillStyle = '#0E2A3B'
      ctx.font = `700 24px ${FONT}`
      ctx.fillText(t, 1174, y + 48)
      ctx.fillStyle = c
      ctx.textAlign = 'left'
      ctx.direction = 'ltr'
      ctx.font = `700 22px ${FONT}`
      ctx.fillText(v, 846, y + 48)
      ctx.direction = 'rtl'
      ctx.textAlign = 'right'
    })
  })
}

/** Canvas with the pulsing button label (drawn once; pulsing is done by scaling/brightening the mesh). */
export function openButtonTexture() {
  return make('openbtn2', 768, 140, (ctx) => {
    ctx.fillStyle = '#0E2A3B'
    roundRect(ctx, 0, 0, 768, 140, 70)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `700 50px ${FONT}`
    ctx.fillText('Open MISBAR Dashboard', 384, 74)
  })
}

/** Wall screen in the ETMA office: a simple trend chart. */
export function wallChartTexture() {
  return make('wallchart', 768, 432, (ctx) => {
    ctx.fillStyle = '#10221b'
    ctx.fillRect(0, 0, 768, 432)
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'
    for (let y = 80; y < 400; y += 60) {
      ctx.beginPath()
      ctx.moveTo(40, y)
      ctx.lineTo(740, y)
      ctx.stroke()
    }
    ctx.fillStyle = '#eaf5ee'
    ctx.font = `600 30px ${FONT}`
    ctx.fillText('Community air station \u00b7 benzene', 40, 50)
    ctx.strokeStyle = '#E5484D'
    ctx.lineWidth = 5
    ctx.beginPath()
    for (let i = 0; i <= 60; i++) {
      const x = 40 + i * 11.6
      const v = i < 40 ? 330 - Math.sin(i * 0.7) * 10 : 330 - (i - 40) * 9 - Math.sin(i) * 8
      if (i === 0) ctx.moveTo(x, v)
      else ctx.lineTo(x, v)
    }
    ctx.stroke()
  })
}
