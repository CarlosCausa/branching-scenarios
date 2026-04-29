import React, { useEffect, useMemo, useRef, useState } from 'react'
import type { Overlay, OverlayKind } from '../types'
import { API_BASE } from '../utils/api'
import BubbleText from '../components/BubbleText'

// ✅ Burbuja única configurable
import SpeechBubbleRect from '../components/SpeechBubbleRect.jsx'

type BubbleTheme = {
  bubbleColor: string
  bubbleTextColor: string
  bubbleBg: string
}

type Props = {
  mediaType: 'image' | 'video'
  mediaUrl: string
  overlays: Overlay[]
  onChange: (next: Overlay[]) => void

  // ✅ NUEVO: aplicar "tema" de burbujas a escena/todas (viene del SceneEditor)
  onApplyBubbleThemeGlobal?: (theme: Partial<BubbleTheme>, scope: 'scene' | 'all') => void
}

type DragMode =
  | null
  | {
      id: string
      kind: 'move' | 'resize'
      handle?: 'nw' | 'ne' | 'sw' | 'se'
      startX: number
      startY: number
      start: Overlay
    }

const genId = () =>
  globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)

export default function OverlayEditor({
  mediaType,
  mediaUrl,
  overlays,
  onChange,
  onApplyBubbleThemeGlobal,
}: Props) {
  const stageRef = useRef<HTMLDivElement>(null)

  // ✅ Medir el tamaño REAL del media (img/video), no del wrapper con padding
  const mediaRef = useRef<HTMLImageElement | HTMLVideoElement | null>(null)

  const [size, setSize] = useState({ w: 0, h: 0 })
  const [selected, setSelected] = useState<string | null>(null)
  const [drag, setDrag] = useState<DragMode>(null)

  // ✅ Tema global de burbujas (en el editor)
  const [bubbleTheme, setBubbleTheme] = useState<BubbleTheme>({
    bubbleColor: '#111827',
    bubbleTextColor: '#111827',
    bubbleBg: '#ffffffcc',
  })

  const resolvedUrl = useMemo(() => {
    if (!mediaUrl) return ''
    if (mediaUrl.startsWith('http://') || mediaUrl.startsWith('https://')) return mediaUrl
    if (mediaUrl.startsWith('/uploads') || mediaUrl.startsWith('/public')) return `${API_BASE}${mediaUrl}`
    return mediaUrl
  }, [mediaUrl])

  // ✅ Medir tamaño del media para calcular px (CONSISTENTE con Player)
  // ⚠️ NO fallback al stageRef (stage tiene padding y distorsiona)
  const syncSize = () => {
    const el = mediaRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    setSize(prev => {
      const w = Math.round(r.width)
      const h = Math.round(r.height)
      if (prev.w === w && prev.h === h) return prev
      return { w, h }
    })
  }

  // ✅ ResizeObserver SOLO sobre el media (no stage)
  // Lo re-enganchamos cada vez que cambia la URL o el tipo
  useEffect(() => {
    const el = mediaRef.current
    if (!el) return

    const ro = new ResizeObserver(entries => {
      const r = entries[0].contentRect
      setSize(prev => {
        const w = Math.round(r.width)
        const h = Math.round(r.height)
        if (prev.w === w && prev.h === h) return prev
        return { w, h }
      })
    })

    ro.observe(el)
    requestAnimationFrame(syncSize)
    return () => ro.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedUrl, mediaType])

  // Respaldo: resize global
  useEffect(() => {
    const onResize = () => syncSize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // helpers px<->norm
  const px = (n: number, axis: 'x' | 'y' | 'w' | 'h') =>
    n * (axis === 'x' || axis === 'w' ? size.w : size.h)
  const clamp01 = (v: number) => Math.max(0, Math.min(1, v))

  const sel = useMemo(() => overlays.find(o => o.id === selected) || null, [overlays, selected])

  // Drag handlers
  useEffect(() => {
    function onMove(e: MouseEvent) {
      if (!drag || !size.w || !size.h) return
      const dx = (e.clientX - drag.startX) / size.w
      const dy = (e.clientY - drag.startY) / size.h

      onChange(
        overlays.map(ov => {
          if (ov.id !== drag.id) return ov
          const s = drag.start as any
          const o = ov as any

          if (drag.kind === 'move') {
            const nx = clamp01(s.x + dx)
            const ny = clamp01(s.y + dy)
            return { ...o, x: nx, y: ny }
          }

          if (drag.kind === 'resize') {
            const handle = drag.handle || 'se'
            let nx = s.x
            let ny = s.y
            let nw = s.w
            let nh = s.h

            if (handle.includes('e')) nw = clamp01(s.w + dx)
            if (handle.includes('s')) nh = clamp01(s.h + dy)
            if (handle.includes('w')) {
              nx = clamp01(s.x + dx)
              nw = clamp01(s.w - dx)
            }
            if (handle.includes('n')) {
              ny = clamp01(s.y + dy)
              nh = clamp01(s.h - dy)
            }

            nw = Math.max(0.02, nw)
            nh = Math.max(0.02, nh)

            return { ...o, x: nx, y: ny, w: nw, h: nh }
          }

          return ov
        }),
      )
    }

    function onUp() {
      if (!drag) return
      setDrag(null)
    }

    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [drag, overlays, onChange, size.w, size.h])

  const addOverlay = (kind: OverlayKind) => {
    const base: any = {
      id: genId(),
      kind,
      x: 0.1,
      y: 0.1,
      w: 0.3,
      h: 0.2,
      opacity: 1,
      stroke: '#111827',
      fill: 'transparent',
      strokeWidth: 2,
      fontSize: 18,
      text: kind === 'text' ? 'Texto' : '',
    }

    if (kind === 'bubble') {
      base.text = 'Hola'
      base.bubbleBg = bubbleTheme.bubbleBg
      base.bubbleColor = bubbleTheme.bubbleColor
      base.bubbleTextColor = bubbleTheme.bubbleTextColor
      base.tailSide = 'left'
      base.tailOffset = 0.5
      base.vAlign = 'center'
      base.textAlign = 'center'
      base.bubbleShape = 'rect'
      base.bubbleType = undefined
    }

    onChange([...overlays, base])
    setSelected(base.id)
  }

  const removeSelected = () => {
    if (!selected) return
    onChange(overlays.filter(o => o.id !== selected))
    setSelected(null)
  }

  const updateSelected = (patch: Partial<any>) => {
    if (!selected) return
    onChange(
      overlays.map(o => {
        if (o.id !== selected) return o
        return { ...(o as any), ...patch }
      }),
    )
  }

  const applyThemeTo = (scope: 'scene' | 'all') => {
    if (!onApplyBubbleThemeGlobal) return
    onApplyBubbleThemeGlobal(
      {
        bubbleBg: bubbleTheme.bubbleBg,
        bubbleColor: bubbleTheme.bubbleColor,
        bubbleTextColor: bubbleTheme.bubbleTextColor,
      },
      scope,
    )
  }

  const buttonStyle: React.CSSProperties = {
    padding: '6px 10px',
    borderRadius: 10,
    border: '1px solid #e5e7eb',
    background: '#fff',
    cursor: 'pointer',
    fontSize: 13,
  }

  return (
    <div>
      {/* Toolbar */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 10 }}>
        <button style={buttonStyle} onClick={() => addOverlay('rect')}>
          ▢ Rect
        </button>
        <button style={buttonStyle} onClick={() => addOverlay('ellipse')}>
          ◯ Elipse
        </button>
        <button style={buttonStyle} onClick={() => addOverlay('text')}>
          T Texto
        </button>
        <button style={buttonStyle} onClick={() => addOverlay('bubble')}>
          💬 Burbuja
        </button>

        <div style={{ flex: 1 }} />

        <button
          style={{
            ...buttonStyle,
            background: selected ? '#ef4444' : '#f3f4f6',
            color: selected ? '#fff' : '#6b7280',
            borderColor: selected ? '#ef4444' : '#e5e7eb',
          }}
          disabled={!selected}
          onClick={removeSelected}
        >
          Eliminar
        </button>
      </div>

      {/* Theme controls */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr 1fr 1fr',
          gap: 10,
          alignItems: 'end',
          background: '#fff',
          border: '1px solid #e5e7eb',
          borderRadius: 12,
          padding: 10,
          marginBottom: 10,
        }}
      >
        <div>
          <div className="small">Color contorno (global)</div>
          <input
            type="color"
            value={bubbleTheme.bubbleColor}
            onChange={e => setBubbleTheme(t => ({ ...t, bubbleColor: e.target.value }))}
          />
        </div>

        <div>
          <div className="small">Color texto (global)</div>
          <input
            type="color"
            value={bubbleTheme.bubbleTextColor}
            onChange={e => setBubbleTheme(t => ({ ...t, bubbleTextColor: e.target.value }))}
          />
        </div>

        <div>
          <div className="small">Fondo (global)</div>
          <input
            type="color"
            value={bubbleTheme.bubbleBg.replace(/cc$/i, '')}
            onChange={e => setBubbleTheme(t => ({ ...t, bubbleBg: `${e.target.value}cc` }))}
          />
          <div className="small" style={{ opacity: 0.7 }}>
            Si quieres transparencia, usa un color con alpha (si tu picker lo soporta).
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <button
            style={{
              ...buttonStyle,
              background: '#1f2937',
              color: '#fff',
              borderColor: '#1f2937',
            }}
            onClick={() => applyThemeTo('scene')}
            disabled={!onApplyBubbleThemeGlobal}
          >
            Aplicar a todas las burbujas (escena)
          </button>
          <button
            style={{
              ...buttonStyle,
              background: '#1f2937',
              color: '#fff',
              borderColor: '#1f2937',
            }}
            onClick={() => applyThemeTo('all')}
            disabled={!onApplyBubbleThemeGlobal}
          >
            Aplicar a todas las escenas
          </button>
        </div>
      </div>

      {/* Inspector */}
      {sel && (
        <div
          style={{
            background: '#fff',
            border: '1px solid #e5e7eb',
            borderRadius: 12,
            padding: 10,
            marginBottom: 10,
            display: 'grid',
            gridTemplateColumns: 'repeat(6, 1fr)',
            gap: 10,
          }}
        >
          <div style={{ gridColumn: 'span 2' }}>
            <div className="small">ID</div>
            <div style={{ fontFamily: 'monospace', fontSize: 12 }}>{sel.id}</div>
          </div>

          <div>
            <div className="small">x</div>
            <input
              type="number"
              step="0.01"
              value={(sel as any).x ?? 0}
              onChange={e => updateSelected({ x: clamp01(Number(e.target.value)) })}
            />
          </div>
          <div>
            <div className="small">y</div>
            <input
              type="number"
              step="0.01"
              value={(sel as any).y ?? 0}
              onChange={e => updateSelected({ y: clamp01(Number(e.target.value)) })}
            />
          </div>
          <div>
            <div className="small">w</div>
            <input
              type="number"
              step="0.01"
              value={(sel as any).w ?? 0}
              onChange={e => updateSelected({ w: clamp01(Number(e.target.value)) })}
            />
          </div>
          <div>
            <div className="small">h</div>
            <input
              type="number"
              step="0.01"
              value={(sel as any).h ?? 0}
              onChange={e => updateSelected({ h: clamp01(Number(e.target.value)) })}
            />
          </div>

          {(sel as any).kind === 'bubble' && (
            <>
              <div style={{ gridColumn: 'span 6' }}>
                <div className="small">Texto burbuja</div>
                <textarea
                  value={(sel as any).text || ''}
                  onChange={e => updateSelected({ text: e.target.value })}
                  style={{ width: '100%', minHeight: 60 }}
                />
              </div>

              <div>
                <div className="small">Tail side</div>
                <select
                  value={(sel as any).tailSide || 'left'}
                  onChange={e => updateSelected({ tailSide: e.target.value })}
                >
                  <option value="left">left</option>
                  <option value="right">right</option>
                  <option value="top">top</option>
                  <option value="bottom">bottom</option>
                </select>
              </div>

              <div>
                <div className="small">Tail offset</div>
                <input
                  type="number"
                  step="0.01"
                  value={typeof (sel as any).tailOffset === 'number' ? (sel as any).tailOffset : 0.5}
                  onChange={e => updateSelected({ tailOffset: clamp01(Number(e.target.value)) })}
                />
              </div>
            </>
          )}
        </div>
      )}

      {/* STAGE */}
      <div
        ref={stageRef}
        className="overlay-wrap"
        style={{
          position: 'relative',
          width: '100%',
          background: '#f8fafc',
          border: '1px solid #e5e7eb',
          borderRadius: 12,
          padding: 8,
        }}
        onMouseDown={() => setSelected(null)}
      >
        <div className="overlay-stage" style={{ position: 'relative' }}>
          {mediaType === 'video' ? (
            <video
              ref={mediaRef as any}
              src={resolvedUrl}
              controls
              style={{ width: '100%', borderRadius: 8, display: 'block' }}
              onLoadedMetadata={() => requestAnimationFrame(syncSize)}
            />
          ) : (
            <img
              ref={mediaRef as any}
              src={resolvedUrl}
              alt=""
              draggable={false}
              style={{ width: '100%', borderRadius: 8, display: 'block' }}
              onLoad={() => requestAnimationFrame(syncSize)}
            />
          )}
{/* Overlays */}
<div style={{ position: 'absolute', inset: 0 }}>
  {/* TEXT overlays */}
  {overlays
    .filter(o => o.kind === 'text')
    .map(o => {
      const left = px(o.x, 'x')
      const top = px(o.y, 'y')
      const w = px(o.w, 'w')
      const h = px(o.h, 'h')
      const isSel = o.id === selected

      return (
        <div
          key={o.id}
          onMouseDown={e => {
            e.stopPropagation()
            setSelected(o.id)
            setDrag({
              id: o.id,
              kind: 'move',
              startX: e.clientX,
              startY: e.clientY,
              start: { ...(o as any) },
            })
          }}
          style={{
            position: 'absolute',
            left,
            top,
            width: w,
            height: h,
            cursor: 'move',
            opacity: (o as any).opacity ?? 1,
            background: (o as any).fill || 'transparent',
            color: (o as any).stroke || '#111827',
            fontSize: (o as any).fontSize ?? 22,
            fontWeight: 700,
            padding: 6,
            lineHeight: 1.15,
            whiteSpace: 'pre-wrap',
            overflowWrap: 'anywhere',
            wordBreak: 'break-word',
            overflow: 'hidden',
            textShadow: '0 1px 2px rgba(0,0,0,.35)',
            outline: isSel ? '2px solid #2563eb' : 'none',
            borderRadius: 8,
            pointerEvents: 'auto',
          }}
          title="Selecciona el texto (edítalo en el inspector)"
        >
          {(o as any).text || ''}
        </div>
      )
    })}

  {/* BUBBLES overlays */}
  {overlays
    .filter(o => o.kind === 'bubble')
    .map(o => {
      const left = px(o.x, 'x')
      const top = px(o.y, 'y')
      const w = px(o.w, 'w')
      const h = px(o.h, 'h')
      const isSel = o.id === selected

      return (
        <div
          key={o.id}
          onMouseDown={e => {
            e.stopPropagation()
            setSelected(o.id)
            setDrag({
              id: o.id,
              kind: 'move',
              startX: e.clientX,
              startY: e.clientY,
              start: { ...(o as any) },
            })
          }}
          style={{
            position: 'absolute',
            left,
            top,
            width: w,
            height: h,
            opacity: (o as any).opacity ?? 1,
            outline: isSel ? '2px solid #2563eb' : 'none',
            borderRadius: 10,
            cursor: 'move',
            pointerEvents: 'auto',
          }}
        >
          <SpeechBubbleRect
            width={w}
            height={h}
            color={(o as any).bubbleColor || bubbleTheme.bubbleColor}
            bg={(o as any).bubbleBg || bubbleTheme.bubbleBg}
            tailSide={(o as any).tailSide || 'left'}
            tailOffset={
              typeof (o as any).tailOffset === 'number' ? (o as any).tailOffset : 0.5
            }
          />

          {(o as any).text && (
            <BubbleText
              text={(o as any).text}
              width={w}
              height={h}
              color={(o as any).bubbleTextColor || bubbleTheme.bubbleTextColor}
              align={(o as any).textAlign || 'center'}
              vAlign={(o as any).vAlign || 'center'}
              baseFontSize={(o as any).fontSize ?? 18}
              minFontSize={11}
            />
          )}
        </div>
      )
    })}
</div>




        </div>
      </div>
    </div>
  )
}
