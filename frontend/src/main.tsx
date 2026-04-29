


// src/main.tsx
import './styles.css'

import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import App from './App'
import Player from './player/Player'
import ScenarioEditor from './editor/ScenarioEditor'   // <-- usa este

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<App />} />
        <Route path="/dev" element={<ScenarioEditor />} />     {/* <-- editor real */}
        <Route path="/play/:scenarioId" element={<Player />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
)
