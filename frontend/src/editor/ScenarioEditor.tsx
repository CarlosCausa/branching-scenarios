import { useEffect, useRef, useState } from 'react'
import type { Scenario, Scene, Asset } from '../types'
import AssetUploader from './AssetUploader'
import SceneEditor, { makeEmptyScene } from './SceneEditor'
import { listAssets, uploadAssets } from '../utils/api'

import ReactiveButton from 'reactive-button'

// Excel helpers
import { downloadExcelFromScenario, readExcelFile, applyExcelToScenario } from '../utils/scenarioExcel'

const defaultScenario: Scenario = {
  id: 'demo',
  name: 'Demo Branching',
  description: 'Ejemplo mínimo',
  initialSceneId: '',
  scenes: {},
  version: '0.1',
}

export default function ScenarioEditor() {
  const [scenario, setScenario] = useState<Scenario>(defaultScenario)
  const [assets, setAssets] = useState<Asset[]>([])
  const [selected, setSelected] = useState<string>('')
  const [metaCollapsed, setMetaCollapsed] = useState(true)

  // ✅ modo de subida: create vs match
  const [uploadMode, setUploadMode] = useState<'create' | 'match'>('create')


  const [exportState, setExportState] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [importState, setImportState] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const importInputRef = useRef<HTMLInputElement>(null)

  const [excelExportState, setExcelExportState] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [excelImportState, setExcelImportState] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const excelInputRef = useRef<HTMLInputElement>(null)

  const excelMediaFolderRef = useRef<HTMLInputElement>(null)

  const sceneIds = Object.keys(scenario.scenes)

  useEffect(() => {
    listAssets().then(setAssets).catch(() => {})
    const raw = localStorage.getItem('bran:autosave')
    if (raw) {
      try {
        const data = JSON.parse(raw) as Scenario
        if (data?.id) {
          setScenario(data)
          setSelected(Object.keys(data.scenes)[0] || '')
        }
      } catch {
        // ignore
      }
    }
  }, [])

  useEffect(() => {
    localStorage.setItem('bran:autosave', JSON.stringify(scenario))
  }, [scenario])

  function addScene() {
    const id = (prompt('ID de la nueva escena (slug simple):') || '').trim()
    if (!id) return
    if (sceneIds.includes(id)) {
      alert('Ese ID ya existe')
      return
    }
    const s = makeEmptyScene(id)
    setScenario(prev => ({
      ...prev,
      initialSceneId: prev.initialSceneId || id,
      scenes: { ...prev.scenes, [id]: s },
    }))
    setSelected(id)
  }

  function removeScene(id: string) {
    if (!confirm(`¿Eliminar la escena "${id}"?`)) return
    const clone: Record<string, Scene> = { ...scenario.scenes }
    delete clone[id]

    for (const sc of Object.values(clone)) {
      sc.choices = sc.choices.map(c =>
        c.nextSceneId === id ? { ...c, nextSceneId: null } : c
      ) as typeof sc.choices
    }

    const nextInitial =
      scenario.initialSceneId === id ? Object.keys(clone)[0] || '' : scenario.initialSceneId

    setScenario(prev => ({ ...prev, scenes: clone, initialSceneId: nextInitial }))
    if (selected === id) setSelected('')
  }

  function updateScene(s: Scene) {
    setScenario(prev => {
      const scenes = { ...prev.scenes }
      const oldId = selected
      const idChanged = oldId && oldId !== s.id

      if (idChanged) {
        delete scenes[oldId]
        scenes[s.id] = s

        for (const sc of Object.values(scenes)) {
          sc.choices = sc.choices.map(c =>
            c.nextSceneId === oldId ? { ...c, nextSceneId: s.id } : c
          ) as typeof sc.choices
        }

        const nextInitial = prev.initialSceneId === oldId ? s.id : prev.initialSceneId
        setSelected(s.id)
        return { ...prev, scenes, initialSceneId: nextInitial }
      } else {
        scenes[s.id] = s
        return { ...prev, scenes }
      }
    })
  }

  // ─────────────────────────────────────────────────────────────
  // ✅ Nombre “puro” + key normalizada (SIN alterar IDs)
  // ─────────────────────────────────────────────────────────────

  function stripPathAndExt(name: string) {
    const n = (name || '').trim()
    if (!n) return ''
    const last = n.split('/').pop()?.split('\\').pop() || n
    const dot = last.lastIndexOf('.')
    return dot > 0 ? last.slice(0, dot) : last
  }

  function normalizeKey(s: string) {
    const raw = stripPathAndExt(s)
    const noDiacritics = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    return noDiacritics.trim().toLowerCase()
  }

  function buildSceneKeyIndex(scenes: Record<string, Scene>) {
    const map = new Map<string, string>() // key(scene_id) -> scene_id real
    for (const id of Object.keys(scenes)) {
      map.set(normalizeKey(id), id)
    }
    return map
  }

  // ✅ NUEVO: índice por mediaSourceBase guardado en el .bran
  function buildMediaSourceIndex(scenes: Record<string, Scene>) {
    const map = new Map<string, string>() // key(mediaSourceBase) -> scene_id real
    for (const id of Object.keys(scenes)) {
      const sc: any = scenes[id]
      const base = sc?.mediaSourceBase
      if (base) map.set(normalizeKey(base), id)
    }
    return map
  }

  function nextSuffixId(baseId: string, scenes: Record<string, Scene>) {
    const exists = (id: string) => !!scenes[id]
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
    for (const ch of letters) {
      const id = `${baseId}${ch}`
      if (!exists(id)) return id
    }
    for (const a of letters) {
      for (const b of letters) {
        const id = `${baseId}${a}${b}`
        if (!exists(id)) return id
      }
    }
    return `${baseId}_${Date.now()}`
  }

  // ✅ Core: asigna assets → escenas, pero ahora guarda mediaSourceName/base y matchea primero por mediaSourceBase
  function assignUploadedAssetsToScenes(
    uploaded: Asset[],
    opts?: { onlyExisting?: boolean; replaceIfExists?: boolean },
  ) {
    let firstTouched: string | null = null

    setScenario(prev => {
      const scenes: Record<string, Scene> = { ...prev.scenes }
      let initialSceneId = prev.initialSceneId || ''

      const idIndex = buildSceneKeyIndex(scenes)
      const mediaIndex = buildMediaSourceIndex(scenes)

      for (const a of uploaded) {
        const rawName = (a as any).filename || ''
        const baseName = stripPathAndExt(rawName)
        const key = normalizeKey(baseName || rawName)
        if (!key) continue

        const mediaType = (a as any).type === 'video' ? 'video' : 'image'
        const mediaAssetId = (a as any).url

        // ✅ PRIORIDAD 1: match por mediaSourceBase (persistido en .bran)
        const matchedByMedia = mediaIndex.get(key)

        // ✅ PRIORIDAD 2: match por scene_id
        const matchedById = idIndex.get(key)

        const targetId = matchedByMedia || matchedById
        const existing = targetId ? scenes[targetId] : undefined

        // modo match: no creamos escenas nuevas
        if (!existing && opts?.onlyExisting) continue

        // crear escena nueva si está permitido (modo create)
        if (!existing) {
          const newId = baseName || key
          const sc = makeEmptyScene(newId)

          ;(sc as any).media = { type: mediaType, assetId: mediaAssetId }

          // ✅ guardar referencia ORIGINAL (queda dentro del .bran)
          ;(sc as any).mediaSourceName = rawName
          ;(sc as any).mediaSourceBase = baseName || newId

          scenes[newId] = sc
          idIndex.set(normalizeKey(newId), newId)
          mediaIndex.set(normalizeKey((sc as any).mediaSourceBase), newId)

          if (!initialSceneId) initialSceneId = newId
          if (!firstTouched) firstTouched = newId
          continue
        }

        // existe: en modo onlyExisting (post-excel) siempre reemplazamos
        if (opts?.onlyExisting) {
          const sc: any = existing
          sc.media = { type: mediaType, assetId: mediaAssetId }
          sc.mediaSourceName = rawName
          sc.mediaSourceBase = baseName || sc.mediaSourceBase || stripPathAndExt(sc.id)

          scenes[targetId!] = { ...(sc as any) }
          mediaIndex.set(normalizeKey(sc.mediaSourceBase), targetId!)
          if (!firstTouched) firstTouched = targetId!
          continue
        }

        // modo create normal: si no tiene media, asigna; si tiene, crea sufijo
        const hasMedia = !!(existing as any)?.media?.assetId
        if (!hasMedia) {
          const sc: any = existing
          sc.media = { type: mediaType, assetId: mediaAssetId }
          sc.mediaSourceName = rawName
          sc.mediaSourceBase = baseName || sc.mediaSourceBase || stripPathAndExt(sc.id)
          scenes[targetId!] = { ...(sc as any) }
          mediaIndex.set(normalizeKey(sc.mediaSourceBase), targetId!)
          if (!firstTouched) firstTouched = targetId!
          continue
        }

        // conflicto: crea sufijo A/B/C
        const baseId = targetId!
        const newId = nextSuffixId(baseId, scenes)
        const scNew: any = makeEmptyScene(newId)
        scNew.title = `${(existing as any).title || baseId} ${newId.replace(baseId, '')}`.trim()
        scNew.media = { type: mediaType, assetId: mediaAssetId }
        scNew.mediaSourceName = rawName
        scNew.mediaSourceBase = baseName || stripPathAndExt(rawName) || newId

        scenes[newId] = scNew
        idIndex.set(normalizeKey(newId), newId)
        mediaIndex.set(normalizeKey(scNew.mediaSourceBase), newId)
        if (!firstTouched) firstTouched = newId
      }

      return { ...prev, scenes, initialSceneId }
    })

    if (!selected && firstTouched) setSelected(firstTouched)
  }

  // ✅ Sidebar uploader: respeta uploadMode
  function onUploaded(newOnes: Asset[]) {
    setAssets(prev => [...newOnes, ...prev])

    if (uploadMode === 'match') {
      assignUploadedAssetsToScenes(newOnes, { onlyExisting: true, replaceIfExists: true })
    } else {
      assignUploadedAssetsToScenes(newOnes)
    }
  }

  // ─────────────────────────────────────────────────────────────
  // ✅ Excel export/import + carpeta automática
  // ─────────────────────────────────────────────────────────────

  function handleExcelExport() {
    setExcelExportState('loading')
    try {
      downloadExcelFromScenario(scenario)
      setExcelExportState('success')
    } catch (e) {
      console.error(e)
      setExcelExportState('error')
    } finally {
      setTimeout(() => setExcelExportState('idle'), 900)
    }
  }

  async function handleExcelImport(file: File) {
    setExcelImportState('loading')
    try {
      const payload = await readExcelFile(file)
      setScenario(prev => applyExcelToScenario(prev, payload, makeEmptyScene))
      setExcelImportState('success')

      // al importar Excel, cambia modo a match
      setUploadMode('match')

      const first = (payload as any).sceneRows?.[0]?.scene_id
      if (!selected && first) setSelected(String(first))
    } catch (e: any) {
      alert('No pude importar el Excel: ' + (e.message || e))
      setExcelImportState('error')
    } finally {
      setTimeout(() => setExcelImportState('idle'), 1200)
    }
  }

  function isMediaFile(f: File) {
    const t = (f.type || '').toLowerCase()
    if (t.startsWith('image/') || t.startsWith('video/')) return true
    const name = (f.name || '').toLowerCase()
    return (
      name.endsWith('.png') ||
      name.endsWith('.jpg') ||
      name.endsWith('.jpeg') ||
      name.endsWith('.webp') ||
      name.endsWith('.gif') ||
      name.endsWith('.mp4') ||
      name.endsWith('.mov') ||
      name.endsWith('.webm') ||
      name.endsWith('.mkv')
    )
  }

  async function onSelectExcelMediaFolder(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget
    const files = input.files ? Array.from(input.files) : []
    input.value = ''

    const filtered = files.filter(isMediaFile)

    if (!files.length) {
      alert('No seleccionaste carpeta o no se detectaron archivos.')
      return
    }

    if (!filtered.length) {
      alert(
        `Detecté ${files.length} archivos, pero 0 parecen imagen/video.\n` +
        `Tip: revisa extensiones (.png, .jpg, .mp4).`
      )
      return
    }

    try {
      const uploaded = await uploadAssets(filtered)
      setAssets(prev => [...uploaded, ...prev])

      // post-excel: solo asignar a escenas existentes y reemplazar SIEMPRE
      assignUploadedAssetsToScenes(uploaded, { onlyExisting: true, replaceIfExists: true })
    } catch (err: any) {
      alert('No pude subir la carpeta de media: ' + (err?.message || err))
    }
  }

  // ─────────────────────────────────────────────────────────────

  function validateScenario(): string[] {
  const errs: string[] = []
  const ids = new Set(Object.keys(scenario.scenes))

  if (!scenario.initialSceneId || !ids.has(scenario.initialSceneId)) {
    errs.push('initialSceneId no existe')
  }

  for (const sc of Object.values(scenario.scenes)) {
    const mode = (sc as any).mode || 'choices' // default: decisions

    // ✅ Solo exigir 3 opciones si es nodo de decisión
    if (mode === 'choices') {
      if (!Array.isArray(sc.choices) || sc.choices.length !== 3) {
        errs.push(`Escena ${sc.id} no tiene 3 opciones`)
      }
    }

    // Validar nextSceneId SOLO si hay choices (y existen)
    ;(sc.choices || []).forEach((c, idx) => {
      if (c.nextSceneId && !ids.has(c.nextSceneId)) {
        errs.push(
          `Escena ${sc.id} opción ${idx + 1} apunta a scene inexistente: ${c.nextSceneId}`,
        )
      }
    })

    if (!sc.media?.assetId) errs.push(`Escena ${sc.id} sin asset`)
  }

  return errs
}

function getSceneDiagnostics(id: string | null) {
  if (!id) return { errors: [] as string[] }
  const sc = scenario.scenes[id]
  if (!sc) return { errors: ['Escena no encontrada'] }

  const errors: string[] = []
  const mode = (sc as any).mode || 'choices'

  if (!sc.media?.assetId) errors.push('Sin imagen/video asignado')

  // ✅ Solo exigir 3 opciones si es nodo de decisión
  if (mode === 'choices') {
    if (!Array.isArray(sc.choices) || sc.choices.length !== 3) {
      errors.push('Debe tener exactamente 3 opciones')
    }
  }

  const ids = new Set(Object.keys(scenario.scenes))

  ;(sc.choices || []).forEach((c, idx) => {
    if (c.nextSceneId && !ids.has(c.nextSceneId)) {
      errors.push(`Opción ${idx + 1}: nextSceneId no existe (${c.nextSceneId})`)
    }

    // ✅ Solo obligar label si es nodo de decisión (en narrativa puedes ignorar choices)
    if (mode === 'choices' && !String(c.label || '').trim()) {
      errors.push(`Opción ${idx + 1}: texto vacío`)
    }
  })

  return { errors }
}



  function exportBran() {
    const bundle = {
      kind: 'bran:v1',
      exportedAt: new Date().toISOString(),
      scenario,
    }
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${scenario.id || 'escenario'}.bran`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  async function importBran(ev: React.ChangeEvent<HTMLInputElement>) {
    const file = ev.target.files?.[0]
    if (!file) return
    try {
      setImportState('loading')
      const txt = await file.text()
      const data = JSON.parse(txt)
      const imported = data?.kind?.startsWith('bran:') ? data.scenario : data
      if (!imported?.id || !imported?.scenes) throw new Error('Archivo inválido')

      setScenario(imported)
      setSelected(Object.keys(imported.scenes)[0] || '')
      listAssets().then(setAssets).catch(() => {})
      setImportState('success')

      setExcelExportState('loading')
      try {
        downloadExcelFromScenario(imported)
        setExcelExportState('success')
      } catch (e) {
        console.error(e)
        setExcelExportState('error')
      } finally {
        setTimeout(() => setExcelExportState('idle'), 900)
      }
    } catch (e: any) {
      alert('No pude importar el .bran: ' + (e.message || e))
      setImportState('error')
    } finally {
      setTimeout(() => setImportState('idle'), 900)
      if (importInputRef.current) importInputRef.current.value = ''
    }
  }


  function handleExport() {
    setExportState('loading')
    try {
      exportBran()
      setExportState('success')
    } catch {
      setExportState('error')
    } finally {
      setTimeout(() => setExportState('idle'), 900)
    }
  }

  function openInBrowser() {
    const id = String(scenario.id || '').trim()
    if (!id) return
    window.open(`/play/${encodeURIComponent(id)}`, '_blank', 'noopener,noreferrer')
  }

  useEffect(() => {
    if (!selected) return
    if (!scenario.scenes[selected]) {
      setSelected(Object.keys(scenario.scenes)[0] || '')
    }
  }, [scenario.scenes, selected])

  const sceneDiag = getSceneDiagnostics(selected)

  return (
    <div className="editor-shell">
      <div className="editor-top card">
        <div className="editor-top-left">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <div>
              <h2>Editor de branching</h2>
              <div className="small">{scenario.name || 'Sin nombre'} · ID: {scenario.id || '—'}</div>
            </div>
            <button className="btn btn-ghost" onClick={() => setMetaCollapsed(v => !v)}>
              {metaCollapsed ? '▼ Detalles' : '▲ Ocultar'}
            </button>
          </div>

          {!metaCollapsed && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 8, marginTop: 12 }}>
                <div>
                  <label className="label">ID del escenario</label>
                  <input value={scenario.id} onChange={e => setScenario({ ...scenario, id: e.target.value })} />
                </div>
                <div>
                  <label className="label">Nombre</label>
                  <input value={scenario.name} onChange={e => setScenario({ ...scenario, name: e.target.value })} />
                </div>
                <div>
                  <label className="label">Escena inicial</label>
                  <select value={scenario.initialSceneId} onChange={e => setScenario({ ...scenario, initialSceneId: e.target.value })}>
                    <option value="">— Selecciona —</option>
                    {Object.keys(scenario.scenes).map(id => <option key={id} value={id}>{id}</option>)}
                  </select>
                </div>
              </div>

              <div style={{ marginTop: 8 }}>
                <label className="label">Descripción</label>
                <input value={scenario.description || ''} onChange={e => setScenario({ ...scenario, description: e.target.value })} />
              </div>
            </>
          )}
        </div>

        <div className="editor-top-right">
          <div className="editor-actions">
            <ReactiveButton
              buttonState={excelExportState}
              color="blue"
              idleText="📥 Excel (escenas+overlays)"
              loadingText="Generando…"
              successText="Descargado"
              errorText="Error"
              rounded
              shadow
              size="small"
              onClick={handleExcelExport}
            />

            <ReactiveButton
              buttonState={excelImportState}
              color="blue"
              idleText="📤 Importar Excel"
              loadingText="Importando…"
              successText="Importado"
              errorText="Error"
              rounded
              shadow
              size="small"
              onClick={() => excelInputRef.current?.click()}
            />

            <input
              ref={excelInputRef}
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              hidden
              onChange={e => {
                const f = e.currentTarget.files?.[0]
                e.currentTarget.value = ''
                if (!f) return
                excelMediaFolderRef.current?.click()
                handleExcelImport(f)
              }}
            />

            <input
              ref={excelMediaFolderRef}
              type="file"
              multiple
              accept="video/*,image/*"
              // @ts-ignore
              webkitdirectory="true"
              // @ts-ignore
              directory="true"
              hidden
              onChange={onSelectExcelMediaFolder}
            />

            <ReactiveButton
              buttonState={exportState}
              color="blue"
              idleText="⬇️ Exportar .bran"
              loadingText="Exportando…"
              successText="Exportado"
              errorText="Error"
              rounded
              shadow
              size="small"
              onClick={handleExport}
            />
            <ReactiveButton
              buttonState={importState}
              color="green"
              idleText="⬆️ Importar .bran"
              loadingText="Abriendo…"
              successText="Importado"
              errorText="Error"
              rounded
              shadow
              size="small"
              onClick={() => importInputRef.current?.click()}
            />
            <button
              className="btn btn-primary"
              type="button"
              onClick={openInBrowser}
              disabled={!String(scenario.id || '').trim()}
            >
              Abrir en navegador
            </button>

          </div>

          <input ref={importInputRef} type="file" accept=".bran,application/json" hidden onChange={importBran} />
        </div>
      </div>

      <div className="editor-body">
        <aside className="editor-aside card">
          <h3 style={{ marginTop: 0, fontSize: '0.95rem' }}>Escenas</h3>
          <button className="btn btn-primary" onClick={addScene} style={{ marginBottom: 8 }}>+ Nueva escena</button>

          <div style={{ marginBottom: 10 }}>
            <div className="small" style={{ fontWeight: 700, marginBottom: 6 }}>Modo al subir media</div>

            <label className="small" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input
                type="radio"
                name="uploadMode"
                checked={uploadMode === 'match'}
                onChange={() => setUploadMode('match')}
              />
              Solo asignar a escenas existentes (modo Excel)
            </label>

            <label className="small" style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 4 }}>
              <input
                type="radio"
                name="uploadMode"
                checked={uploadMode === 'create'}
                onChange={() => setUploadMode('create')}
              />
              Crear escenas nuevas si no existen
            </label>
          </div>

          <ul className="list">
            {Object.keys(scenario.scenes).map(id => {
              const sc: any = scenario.scenes[id]
              const mode = (sc?.mode || 'choices') as 'choices' | 'continue'
              const isNarrative = mode === 'continue'
              const isSelected = selected === id

              const bg = isSelected ? (isNarrative ? '#ecfeff' : '#eef2ff') : (isNarrative ? '#f0fdfa' : 'transparent')
              const borderLeft = isNarrative ? '6px solid #14b8a6' : '6px solid #6366f1'

              return (
                <li key={id}>
                  <button
                    className="btn btn-ghost"
                    style={{
                      flex: 1,
                      textAlign: 'left',
                      background: bg,
                      borderLeft,
                      borderRadius: 10,
                      paddingLeft: 10,
                    }}
                    onClick={() => setSelected(id)}
                    title={isNarrative ? 'Narrativa (Siguiente)' : 'Decisión (Opciones)'}
                  >
                    {id}
                    <span style={{ marginLeft: 8, fontSize: 11, opacity: 0.65 }}>
                      {isNarrative ? '• NARR' : '• DEC'}
                    </span>
                  </button>

                  <ReactiveButton
                    buttonState="idle"
                    color="red"
                    idleText="🗑️"
                    loadingText="…"
                    successText="✓"
                    errorText="!"
                    rounded
                    shadow
                    size="tiny"
                    onClick={() => removeScene(id)}
                  />
                </li>
              )
            })}
          </ul>

          <h3 style={{ marginTop: 16, fontSize: '0.95rem' }}>Assets</h3>
          <AssetUploader onUploaded={onUploaded} />
          <small className="small">{assets.length} assets</small>
        </aside>

        <main className="editor-main">
          {selected ? (
            <div className="scene-card">
              <SceneEditor
                scene={scenario.scenes[selected]}
                onChange={updateScene}
                assets={assets}
                sceneIdOptions={Object.keys(scenario.scenes)}
              />
            </div>
          ) : (
            <div className="card small">Selecciona o crea una escena para empezar.</div>
          )}
        </main>

        <aside className="editor-sidepanel card">
          <h3 style={{ marginTop: 0, fontSize: '0.95rem' }}>Checklist</h3>
          {sceneDiag.errors.length === 0 ? (
            <div className="small" style={{ color: '#16a34a' }}>✔ Escena consistente</div>
          ) : (
            <ul className="small" style={{ paddingLeft: 18, margin: 0 }}>
              {sceneDiag.errors.map((e, i) => (
                <li key={i} style={{ color: '#b91c1c' }}>{e}</li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  )
}
