import rawOriginal from './steps.json'
import rawA from './steps_a.json'
import rawB from './steps_b.json'
import { SCENARIO } from '../config'

const raw = SCENARIO === 'a' ? rawA : SCENARIO === 'b' ? rawB : rawOriginal

export type Hotspot = { label_en: string; label_ar: string; text_en: string; text_ar: string }
export type Step = {
  id: string
  n: number
  chapter: string
  title_en: string
  title_ar: string
  caption_en: string
  caption_ar: string
  focus: string
  visuals: string[]
  hotspots?: Hotspot[]
  show_readings?: string[]
}
export type Reading = { toluene: number; benzene: number }

export const data = raw as unknown as {
  meta: { title_en: string; title_ar: string; scenario: string; badge_en: string; badge_ar: string; site_en?: string; site_ar?: string }
  lod_ppb: Record<string, number>
  readings: Record<string, Reading>
  steps: Step[]
}

export const STEPS = data.steps
export const LAST_STEP = STEPS.length - 1
export const stepIndex = (id: string) => STEPS.findIndex((s) => s.id === id)

export const CHAPTER_AR: Record<string, string> = {
  Start: 'البداية',
  Site: 'الموقع',
  Factory: 'المصنع',
  Treatment: 'المعالجة',
  Sensor: 'الحساس',
  Community: 'المجتمع',
  Dashboard: 'اللوحة',
  Data: 'البيانات',
  Carbon: 'الكربون النشط',
  MISBAR: 'مِسبار',
  Stack: 'المدخنة',
  People: 'الناس',
  Permit: 'التصريح',
  Compliance: 'الالتزام',
}
