import { createRoot } from 'react-dom/client'
import './index.css'
import './i18n.js'
import App from './App.jsx'

import { lazy, Suspense } from 'react'

const editors = import.meta.env.DEV ? import.meta.glob('./components/Simulator.jsx') : {}
const loadEditor = editors['./components/Simulator.jsx']
const Simulator = loadEditor ? lazy(loadEditor) : null

const Collection = lazy(() => import('./components/CharacterCollection'));
const mode = new URLSearchParams(window.location.search)
createRoot(document.getElementById('root')).render(
  mode.has('collection') ? <Suspense fallback={null}><Collection /></Suspense> : mode.has('dev') && Simulator ? <Suspense fallback={null}><Simulator /></Suspense> : <App simulation={mode.has('preview')} />
)
