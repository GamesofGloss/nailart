import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './glam.css'
import './reviews.css'
import './orders.css'
import App from './App.jsx'

// The admin's homepage editor shows the real homepage in a frame at this address
const HomePreview = lazy(() => import('./components/HomePreview.jsx'))
const isPreview = window.parent !== window && new URLSearchParams(window.location.search).has('home-preview')

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isPreview ? <Suspense><HomePreview /></Suspense> : <App />}
  </StrictMode>,
)
