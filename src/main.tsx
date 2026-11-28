import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// A Discord picture or skin head that fails to load (deleted, or the service is down) falls back to the Minecraft head.
document.addEventListener('error', (e) => {
  const img = e.target
  if (img instanceof HTMLImageElement && (img.src.startsWith('https://cdn.discordapp.com/') || img.src.startsWith('https://mc-heads.net/'))) {
    img.src = '/blob/b10fc9c45160663da0fe5cef7fd93fa4.png'
    img.style.imageRendering = 'pixelated'
  }
}, true)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
