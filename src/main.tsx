// IMPORTANT: Keep @evenrealities/even_hub_sdk as the FIRST import in the entrypoint
// to prevent SDK 0.0.16 shadow-timers ID collisions with native timer IDs.
import '@evenrealities/even_hub_sdk'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import './index.css'

const rootEl = document.getElementById('root')
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
