import { createRoot } from 'react-dom/client'
import { App } from './App'
import { initNavigation } from './module/navigation'
import './style.css'

initNavigation()
createRoot(document.getElementById('app')!).render(<App />)
