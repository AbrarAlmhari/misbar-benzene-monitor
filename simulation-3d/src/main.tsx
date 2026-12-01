import './capture'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/tajawal/400.css'
import '@fontsource/tajawal/500.css'
import '@fontsource/tajawal/700.css'
import '@fontsource/tajawal/800.css'
import '@fontsource/ibm-plex-sans-arabic/400.css'
import '@fontsource/ibm-plex-sans-arabic/500.css'
import '@fontsource/ibm-plex-sans-arabic/600.css'
import '@fontsource/ibm-plex-sans-arabic/700.css'
import './ui/styles.css'
import App from './App'

// Canvas textures (name plates, screens) use the bundled font, so wait for it first.
const fontsReady = Promise.all(
  ['400', '500', '700'].flatMap((w) => [
    document.fonts.load(`${w} 20px "Tajawal"`, 'MISBAR'),
    document.fonts.load(`${w} 20px "Tajawal"`, 'مسبار'),
  ]),
).catch(() => undefined)

fontsReady.then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
