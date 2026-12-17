import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/geist'
import './styles/tokens.css'
import './styles/base.css'
import './styles/select.css'
import { App } from './App'
import { loadDirectory } from './data/directory'
import { loadAppearance } from './lib/appearance'

// names and colours are looked up synchronously everywhere, so they load first
Promise.all([loadDirectory(), loadAppearance()]).finally(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  ),
)
