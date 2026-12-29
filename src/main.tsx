import './index.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { reloadWhenUpdated } from './services/updateService'

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('Root element not found')

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// The dev server refreshes itself.
if (import.meta.env.PROD) reloadWhenUpdated(new URL(import.meta.url).pathname)
