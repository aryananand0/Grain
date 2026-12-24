import { createRoot } from 'react-dom/client'
import { App } from './App'
import { loadRegistry } from './cameras/registry'
import { boot } from './screens/Diagnostics'
import './styles.css'

const root = createRoot(document.getElementById('root')!)
// Your own cameras must be known before the first frame. If storage is unavailable the rest still works.
void loadRegistry().catch((e) => console.error('Storage is unavailable', e)).finally(() => {
  root.render(<App />)
  requestAnimationFrame(() => { boot.ready = performance.now() })
})
