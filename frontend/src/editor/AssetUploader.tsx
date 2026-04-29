import { useState } from 'react'
import { uploadAssets } from '../utils/api'
import type { Asset } from '../types'

export default function AssetUploader({
  onUploaded,
}: {
  onUploaded: (assets: Asset[]) => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function isAllowed(f: File) {
    const t = (f.type || '').toLowerCase()
    return t.startsWith('image/') || t.startsWith('video/')
  }

  async function handleFiles(files: File[]) {
    if (!files.length) return
    setBusy(true)
    setError(null)
    try {
      const res = await uploadAssets(files)
      onUploaded(res)
    } catch (err: any) {
      console.error(err)
      setError(err?.message || 'Error subiendo archivos')
    } finally {
      setBusy(false)
    }
  }

  async function onSelectFiles(e: React.ChangeEvent<HTMLInputElement>) {
    // ✅ captura el target y resetea de una
    const input = e.currentTarget
    const files = input.files ? Array.from(input.files) : []
    input.value = '' // ✅ evita null + permite re-seleccionar el mismo archivo

    const filtered = files.filter(isAllowed)
    await handleFiles(filtered)
  }

  async function onSelectFolder(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget
    const files = input.files ? Array.from(input.files) : []
    input.value = '' // ✅ evita null + permite re-seleccionar la misma carpeta

    const filtered = files.filter(isAllowed)
    await handleFiles(filtered)
  }

  return (
    <div style={{ border: '1px dashed #aaa', padding: 12, borderRadius: 8 }}>
      <div style={{ marginBottom: 8, fontWeight: 600 }}>
        Cargar imágenes / videos
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <label className="btn btn-primary" style={{ cursor: busy ? 'not-allowed' : 'pointer', opacity: busy ? 0.6 : 1 }}>
          📁 Seleccionar archivos
          <input
            type="file"
            multiple
            accept="video/*,image/*"
            onChange={onSelectFiles}
            disabled={busy}
            hidden
          />
        </label>

        <label className="btn" style={{ cursor: busy ? 'not-allowed' : 'pointer', opacity: busy ? 0.6 : 1 }}>
          📂 Seleccionar carpeta
          <input
            type="file"
            multiple
            accept="video/*,image/*"
            // @ts-ignore
            webkitdirectory="true"
            // @ts-ignore
            directory="true"
            onChange={onSelectFolder}
            disabled={busy}
            hidden
          />
        </label>

        {busy && <div className="small">Subiendo…</div>}
      </div>

      {error && <div style={{ color: 'crimson', marginTop: 8 }}>{error}</div>}

      <div className="small muted" style={{ marginTop: 8 }}>
        Tip: para auto-asignación, nombra los archivos igual que la escena: <code>UNO.png</code>, <code>CINCO.mp4</code>, etc.
      </div>
    </div>
  )
}
