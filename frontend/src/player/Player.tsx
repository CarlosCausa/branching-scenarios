import React, { useEffect, useMemo, useRef, useState } from 'react'

import { useLocation, useParams } from 'react-router-dom'
import type { Scenario, Scene, Choice } from '../types'
import { getScenario, saveAttempt, API_BASE } from '../utils/api'
import ChoiceButton from '../components/ChoiceButton'

// ✅ SpeechBubbleRect (tu editor nuevo lo usa)
import SpeechBubbleRect from '../components/SpeechBubbleRect.jsx'
import BubbleText from '../components/BubbleText'

// Burbujas legacy (componentes .jsx)
import Bubble1 from '../components/SpeechBubble1.jsx'
import Bubble2 from '../components/SpeechBubble2.jsx'
import Bubble3 from '../components/SpeechBubble3.jsx'
import Bubble4 from '../components/SpeechBubble4.jsx'
import Bubble5 from '../components/SpeechBubble5.jsx'
import Bubble6 from '../components/SpeechBubble6.jsx'
import Bubble7 from '../components/SpeechBubble7.jsx'
import Bubble8 from '../components/SpeechBubble8.jsx'
import Bubble3Right from '../components/SpeechBubble3Right.jsx'

const BUBBLES: Record<number, React.ComponentType<any>> = {
  1: Bubble1,
  2: Bubble2,
  3: Bubble3,
  4: Bubble4,
  5: Bubble5,
  6: Bubble6,
  7: Bubble7,
  8: Bubble8,
  9: Bubble3Right,
}

type Step = {
  sceneId: string
  sceneTitle: string
  prompt: string
  choiceId: string
  choiceLabel: string
  elapsedMs: number
  scoreDelta: number
}

export default function Player() {
  const { scenarioId } = useParams()
  const location = useLocation()
  const qs = new URLSearchParams(location.search)

  const learnerName = qs.get('name') || ''
  const learnerId = qs.get('id') || ''

  const [scenario, setScenario] = useState<Scenario | null>(null)
  const [currentId, setCurrentId] = useState<string | null>(null)
  const [score, setScore] = useState(0)
  const [path, setPath] = useState<{ sceneId: string; choiceId: string }[]>([])
  const [ended, setEnded] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [sceneEnterTime, setSceneEnterTime] = useState<number | null>(null)
  const [startTime, setStartTime] = useState<number | null>(null)
  const [steps, setSteps] = useState<Step[]>([])

  // ✅ contenedor relativo
  const stageRef = useRef<HTMLDivElement | null>(null)
  const mediaRef = useRef<HTMLImageElement | HTMLVideoElement | null>(null)

  // ✅ IMPORTANTE: medir el tamaño REAL del media, no del contenedor

  const [stageSize, setStageSize] = useState({ w: 0, h: 0 })

  // ✅ helper: sincroniza stageSize basado en mediaRef
  const syncStageSize = () => {
    const el = mediaRef.current || stageRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    setStageSize(prev => {
      const w = Math.round(r.width)
      const h = Math.round(r.height)
      if (prev.w === w && prev.h === h) return prev
      return { w, h }
    })
  }

  // ✅ Observe el elemento correcto: primero el media (si existe), si no el stage
  useEffect(() => {
    let ro: ResizeObserver | null = null

    const attach = () => {
      const target = mediaRef.current || stageRef.current
      if (!target) return
      ro = new ResizeObserver(entries => {
        const r = entries[0].contentRect
        setStageSize(prev => {
          const w = Math.round(r.width)
          const h = Math.round(r.height)
          if (prev.w === w && prev.h === h) return prev
          return { w, h }
        })
      })
      ro.observe(target)
      requestAnimationFrame(syncStageSize)
    }

    attach()

    return () => {
      if (ro) ro.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ✅ respaldo: resize global
  useEffect(() => {
    const onResize = () => syncStageSize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    ;(async () => {
      try {
        if (!scenarioId) return
        const s: Scenario = await getScenario(scenarioId)
        const initialId =
          (s as any).initialSceneId || Object.keys((s as any).scenes)[0] || null
        setScenario(s)
        setCurrentId(initialId)
        const now = Date.now()
        setStartTime(now)
        setSceneEnterTime(now)
        setScore(0)
        setPath([])
        setSteps([])
        setEnded(false)
      } catch (e: any) {
        setError(e.message)
      }
    })()
  }, [scenarioId])

  const scene: Scene | null = useMemo(() => {
    if (!scenario || !currentId) return null
    return (scenario as any).scenes[currentId] || null
  }, [scenario, currentId])

  async function handleImportBran(ev: React.ChangeEvent<HTMLInputElement>) {
    const file = ev.target.files?.[0]
    if (!file) return
    try {
      const txt = await file.text()
      const data = JSON.parse(txt)
      const imported: Scenario = data?.kind?.startsWith('bran:')
        ? data.scenario
        : data

      if (!(imported as any)?.id || !(imported as any)?.scenes) {
        throw new Error('Archivo .bran inválido')
      }

      const initialId =
        (imported as any).initialSceneId ||
        Object.keys((imported as any).scenes)[0] ||
        null

      setScenario(imported)
      setCurrentId(initialId)
      const now = Date.now()
      setStartTime(now)
      setSceneEnterTime(now)
      setScore(0)
      setPath([])
      setSteps([])
      setEnded(false)
      setError(null)

      requestAnimationFrame(syncStageSize)
    } catch (e: any) {
      alert('No pude abrir el .bran: ' + (e.message || e))
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  if (error) {
    return (
      <div className="container">
        <div className="card">
          <h2>Error</h2>
          <pre>{error}</pre>
        </div>
      </div>
    )
  }

  if (!scenario || !scene) {
    return (
      <div className="container">
        <div className="card">
          <h2>Branching Player</h2>
          <p className="small">
            Asegúrate de haber configurado un escenario o carga un archivo{' '}
            <code>.bran</code>.
          </p>
          <button
            className="btn btn-primary"
            onClick={() => fileInputRef.current?.click()}
          >
            📂 Abrir .bran
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".bran,application/json"
            hidden
            onChange={handleImportBran}
          />
        </div>
      </div>
    )
  }

  // ─────────────────────────────────────────────────────────────
  // score determinístico desde el path con tu regla
  // ─────────────────────────────────────────────────────────────

  function computeTotalScoreFromPath(
    scen: any,
    p: { sceneId: string; choiceId: string }[],
  ) {
    let total = 0
    const hasPenalty = new Map<string, boolean>()
    const positiveAwarded = new Map<string, boolean>()

    for (const step of p) {
      const sc = scen?.scenes?.[step.sceneId]
      if (!sc) continue
      if (step.choiceId === 'continue') continue

      const ch = (sc.choices || []).find((c: any) => c.id === step.choiceId)
      if (!ch) continue

      const d = Number(ch.scoreDelta || 0)

      if (d < 0) {
        total += d
        hasPenalty.set(step.sceneId, true)
        continue
      }

      if (d > 0) {
        if (hasPenalty.get(step.sceneId)) continue
        if (positiveAwarded.get(step.sceneId)) continue
        total += d
        positiveAwarded.set(step.sceneId, true)
        continue
      }
    }

    return total
  }

  function finishScenario(
    finalScore: number,
    finalPath: { sceneId: string; choiceId: string }[],
    finalSteps: Step[],
  ) {
    if (!scenario) return
    setEnded(true)

    const endMs = Date.now()
    const startMs = startTime ?? endMs
    const totalMs = endMs - startMs

    saveAttempt({
      scenarioId: (scenario as any).id,
      learnerId: learnerId || learnerName || '',
      totalScore: finalScore,
      path: finalPath,
    })

    const lines: string[] = []
    lines.push(`Nombre: ${learnerName || '-'}`)
    lines.push(`Cédula: ${learnerId || '-'}`)
    lines.push(`Escenario: ${(scenario as any).name} (id: ${(scenario as any).id})`)
    lines.push(`Fecha inicio: ${new Date(startMs).toLocaleString()}`)
    lines.push(`Fecha fin: ${new Date(endMs).toLocaleString()}`)
    lines.push(`Duración total: ${(totalMs / 1000).toFixed(1)} s`)
    lines.push(`Puntaje final: ${finalScore}`)
    lines.push('')

    finalSteps.forEach((st, idx) => {
      lines.push(`Pregunta ${idx + 1}`)
      lines.push(`  Escena: ${st.sceneId} — ${st.sceneTitle}`)
      lines.push(`  Consigna: ${st.prompt}`)
      lines.push(`  Respuesta: ${st.choiceLabel} (choiceId=${st.choiceId})`)
      lines.push(`  Δ puntaje: ${st.scoreDelta}`)
      lines.push(`  Tiempo respuesta: ${(st.elapsedMs / 1000).toFixed(2)} s`)
      lines.push('')
    })

    const txt = lines.join('\n')
    const fileName = `${(scenario as any).id}_${learnerId || 'sin_id'}_${new Date()
      .toISOString()
      .replace(/[:.]/g, '-')}.txt`
    downloadTxt(txt, fileName)
  }

  function goToSceneOrFinish(
    nextSceneId: string | null | undefined,
    nextScore: number,
    nextPath: { sceneId: string; choiceId: string }[],
    nextSteps: Step[],
  ) {
    if (!scenario || !scene) return

    if (!nextSceneId || !(scenario as any).scenes[nextSceneId]) {
      finishScenario(nextScore, nextPath, nextSteps)
      return
    }

    const nextScene = (scenario as any).scenes[nextSceneId] as Scene
    setCurrentId((nextScene as any).id)
    setSceneEnterTime(Date.now())

    requestAnimationFrame(syncStageSize)

    if ((nextScene as any).end) {
      finishScenario(nextScore, nextPath, nextSteps)
    }
  }

  function handleChoice(c: Choice) {
    if (!scenario || !scene) return
    const now = Date.now()
    const elapsed = sceneEnterTime ? now - sceneEnterTime : 0

    const step: Step = {
      sceneId: (scene as any).id,
      sceneTitle: (scene as any).title,
      prompt: (scene as any).prompt,
      choiceId: (c as any).id,
      choiceLabel: (c as any).label,
      elapsedMs: elapsed,
      scoreDelta: (c as any).scoreDelta || 0,
    }
    const nextSteps = [...steps, step]
    setSteps(nextSteps)

    const nextPath = [...path, { sceneId: (scene as any).id, choiceId: (c as any).id }]
    setPath(nextPath)

    const computedScore = computeTotalScoreFromPath(scenario as any, nextPath)
    setScore(computedScore)

    goToSceneOrFinish((c as any).nextSceneId, computedScore, nextPath, nextSteps)
  }

  function handleContinue() {
    if (!scenario || !scene) return
    const now = Date.now()
    const elapsed = sceneEnterTime ? now - sceneEnterTime : 0

    const label = (scene as any).continueLabel || 'Siguiente'
    const nextSceneId = (scene as any).continueNextSceneId || null

    const step: Step = {
      sceneId: (scene as any).id,
      sceneTitle: (scene as any).title,
      prompt: (scene as any).prompt,
      choiceId: 'continue',
      choiceLabel: label,
      elapsedMs: elapsed,
      scoreDelta: 0,
    }
    const nextSteps = [...steps, step]
    setSteps(nextSteps)

    const nextPath = [...path, { sceneId: (scene as any).id, choiceId: 'continue' }]
    setPath(nextPath)

    const computedScore = computeTotalScoreFromPath(scenario as any, nextPath)
    setScore(computedScore)

    if ((scene as any).end) {
      finishScenario(computedScore, nextPath, nextSteps)
      return
    }

    goToSceneOrFinish(nextSceneId, computedScore, nextPath, nextSteps)
  }

  const mode = ((scene as any).mode || 'choices') as 'choices' | 'continue'

  function alignItemsFromVAlign(vAlign: any) {
    if (vAlign === 'top') return 'flex-start'
    if (vAlign === 'bottom') return 'flex-end'
    return 'center'
  }

  return (
    <div className="container">
      <header className="header">
        <div>
          <strong>{(scenario as any).name}</strong>
          <div className="small">
            {learnerName && <>Participante: {learnerName}</>}{' '}
            {learnerId && <>· ID: {learnerId}</>}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button className="btn btn-ghost" onClick={() => fileInputRef.current?.click()}>
            📂 Abrir .bran
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".bran,application/json"
            hidden
            onChange={handleImportBran}
          />
          <div>
            Puntaje: <strong>{score}</strong>
          </div>
        </div>
      </header>

      <article className="card">
        <h2 style={{ marginTop: 0 }}>{(scene as any).title}</h2>

        {/* MEDIO + OVERLAYS */}
        <div ref={stageRef} style={{ position: 'relative', marginBottom: 12 }}>
          {(scene as any).media?.type === 'video' ? (
            <video
              ref={mediaRef as any}
              src={resolveAssetUrl((scene as any).media.assetId)}
              controls
              style={{ width: '100%', borderRadius: 8, display: 'block' }}
              onPlay={() => setSceneEnterTime(Date.now())}
              onLoadedMetadata={() => requestAnimationFrame(syncStageSize)}
            />
          ) : (
            <img
              ref={mediaRef as any}
              src={resolveAssetUrl((scene as any).media.assetId)}
              alt={(scene as any).title}
              style={{ width: '100%', borderRadius: 8, display: 'block' }}
              onLoad={() => {
                setSceneEnterTime(Date.now())
                requestAnimationFrame(syncStageSize)
              }}
              onError={e => (e.currentTarget.style.display = 'none')}
            />
          )}

          {/* SVG solo para rect/ellipse */}
          {Array.isArray((scene as any).overlays) &&
            (scene as any).overlays.some((o: any) => o.kind === 'rect' || o.kind === 'ellipse') && (
              <svg
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  pointerEvents: 'none',
                }}
              >
                {(scene as any).overlays
                  .filter((o: any) => o.kind === 'rect' || o.kind === 'ellipse')
                  .map((o: any) => {
                    const x = `${o.x * 100}%`
                    const y = `${o.y * 100}%`
                    const w = `${o.w * 100}%`
                    const h = `${o.h * 100}%`
                    const common: any = {
                      fill: o.fill || 'transparent',
                      stroke: o.stroke || '#111827',
                      opacity: o.opacity ?? 1,
                      strokeWidth: o.strokeWidth ?? 2,
                    }

                    if (o.kind === 'rect') {
                      return <rect key={o.id} x={x} y={y} width={w} height={h} rx={6} {...common} />
                    }

                    return (
                      <ellipse
                        key={o.id}
                        cx={`calc(${x} + ${w} / 2)`}
                        cy={`calc(${y} + ${h} / 2)`}
                        rx={`calc(${w} / 2)`}
                        ry={`calc(${h} / 2)`}
                        {...common}
                      />
                    )
                  })}
              </svg>
            )}

          {/* HTML overlays: texto + burbujas */}
          {Array.isArray((scene as any).overlays) && (scene as any).overlays.length > 0 && (
            <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
              {/* TEXT overlays */}
              {(scene as any).overlays
                .filter((o: any) => o.kind === 'text')
                .map((o: any) => {
                  const left = `${o.x * 100}%`
                  const top = `${o.y * 100}%`
                  const width = `${o.w * 100}%`
                  const height = `${o.h * 100}%`

                  return (
                    <div
                      key={o.id}
                      style={{
                        position: 'absolute',
                        left,
                        top,
                        width,
                        height,
                        opacity: o.opacity ?? 1,
                        background: o.fill || 'transparent',
                        color: o.stroke || '#111827',
                        fontSize: o.fontSize ?? 22,
                        lineHeight: 1.15,
                        padding: '4px 6px',
                        whiteSpace: 'pre-wrap',
                        overflowWrap: 'anywhere',
                        wordBreak: 'break-word',
                        overflow: 'hidden',
                        textShadow: '0 1px 2px rgba(0,0,0,.35)',
                        zIndex: 20,
                      }}
                    >
                      {o.text || ''}
                    </div>
                  )
                })}

              {/* BUBBLES overlays (NUEVAS + LEGACY) */}
              {(scene as any).overlays
                .filter((o: any) => o.kind === 'bubble')
                .map((o: any) => {
                  const leftPx = (o.x ?? 0) * stageSize.w
                  const topPx = (o.y ?? 0) * stageSize.h
                  const wPx = (o.w ?? 0) * stageSize.w
                  const hPx = (o.h ?? 0) * stageSize.h

                  if (!wPx || !hPx) return null

                  const isNewRectBubble =
                    o.tailSide != null ||
                    o.tailOffset != null ||
                    o.bubbleShape === 'rect' ||
                    !o.bubbleType

                  return (
                    <div
                      key={o.id}
                      style={{
                        position: 'absolute',
                        left: leftPx,
                        top: topPx,
                        width: wPx,
                        height: hPx,
                        opacity: o.opacity ?? 1,
                        zIndex: 30,
                      }}
                    >
                      {isNewRectBubble ? (
                        <SpeechBubbleRect
                          width={wPx}
                          height={hPx}
                          color={o.bubbleColor || '#111827'}
                          bg={o.bubbleBg || '#ffffffcc'}
                          tailSide={o.tailSide || 'left'}
                          tailOffset={typeof o.tailOffset === 'number' ? o.tailOffset : 0.5}
                        />
                      ) : (
                        (() => {
                          const Comp = BUBBLES[o.bubbleType || 1] || Bubble1
                          return <Comp width={wPx} height={hPx} color={o.bubbleColor || '#111827'} bg={o.bubbleBg} />
                        })()
                      )}

{o.text && (
  <BubbleText
    text={o.text}
    width={wPx}
    height={hPx}
    color={o.bubbleTextColor || '#111827'}
    align={o.textAlign || 'center'}
    vAlign={o.vAlign || 'center'}
    baseFontSize={o.fontSize ?? 18}
    minFontSize={11}
  />
)}

                    </div>
                  )
                })}
            </div>
          )}
        </div>

        <p style={{ fontSize: 19, lineHeight: 1.45 }}>{(scene as any).prompt}</p>

        {mode === 'continue' ? (
          <div className="grid-choices">
            <ChoiceButton
              label={(scene as any).continueLabel || 'Siguiente'}
              color="primary"
              onClick={handleContinue}
            />
          </div>
        ) : (
          <div className="grid-choices">
            {(scene as any).choices.map((c: any) => (
              <ChoiceButton key={c.id} label={c.label} color="primary" onClick={() => handleChoice(c)} />
            ))}
          </div>
        )}

        {ended && (
          <div className="note" style={{ marginTop: 16 }}>
            <strong>Fin del escenario.</strong> Tu puntaje: <strong>{score}</strong> – Se ha descargado un archivo{' '}
            <code>.txt</code> con el detalle de tus respuestas.
          </div>
        )}
      </article>
    </div>
  )
}

function resolveAssetUrl(assetId: string) {
  if (!assetId) return ''
  if (assetId.startsWith('http://') || assetId.startsWith('https://')) return assetId
  if (assetId.startsWith('/uploads') || assetId.startsWith('/public')) {
    return `${API_BASE}${assetId}`
  }
  return assetId
}

function downloadTxt(content: string, fileName: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}