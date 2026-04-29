import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

export default function App() {
  const [name, setName] = useState('')
  const [cedula, setCedula] = useState('')
  const [scenarioId, setScenarioId] = useState('demo')
  const navigate = useNavigate()

  function handlePlay(e: React.FormEvent) {
    e.preventDefault()
    if (!scenarioId.trim()) return
    const params = new URLSearchParams()
    if (name) params.set('name', name)
    if (cedula) params.set('id', cedula)
    navigate(`/play/${encodeURIComponent(scenarioId)}?${params.toString()}`)
  }

  return (
    <div className="container">
      <div className="card" style={{ maxWidth: 640, margin: '40px auto' }}>
        <h1 style={{ marginTop: 0 }}>Branching Scenarios</h1>
        <p className="small">
          Editor en <code>/dev</code> y Player en <code>/play/:scenarioId</code>.
        </p>

        <hr style={{ margin: '12px 0', borderColor: '#e5e7eb' }} />

        <form onSubmit={handlePlay} style={{ display: 'grid', gap: 10 }}>
          <div>
            <label className="label">Nombre del participante</label>
            <input
              placeholder="Ej. Juan Pérez"
              value={name}
              onChange={e => setName(e.target.value)}
            />
          </div>
          <div>
            <label className="label">Cédula / Documento</label>
            <input
              placeholder="Ej. 123456789"
              value={cedula}
              onChange={e => setCedula(e.target.value)}
            />
          </div>
          <div>
            <label className="label">ID del escenario</label>
            <input
              placeholder="demo"
              value={scenarioId}
              onChange={e => setScenarioId(e.target.value)}
            />
            <div className="small" style={{ marginTop: 4 }}>
              Normalmente usarás <code>demo</code> o el ID que definiste en el editor.
            </div>
          </div>

          <div style={{ marginTop: 8, display: 'flex', gap: 8 }}>
            <button type="submit" className="btn btn-primary">
              ▶️ Iniciar Player
            </button>
            <Link to="/dev" className="btn btn-ghost">
              🛠️ Abrir Editor (dev)
            </Link>
          </div>
        </form>
      </div>
    </div>
  )
}
