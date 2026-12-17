import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/geist'
import './styles/tokens.css'
import './styles/base.css'
import './styles/select.css'
import { App } from './App'
import { loadDirectory } from './data/directory'

// names and colours are looked up synchronously everywhere, so they load first
loadDirectory().finally(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  ),
)
