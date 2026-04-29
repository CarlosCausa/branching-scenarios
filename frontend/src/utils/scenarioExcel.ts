import * as XLSX from 'xlsx'
import type { Scenario, Scene, Choice } from '../types'

/**
 * Excel “roundtrip”:
 * - Hoja ESCENAS: preguntas / nodo-narrativa / opciones + media_source_*
 * - Hoja OVERLAYS: burbujas + textos (1 fila por overlay)
 */

export const SHEET_SCENES = 'ESCENAS'
export const SHEET_OVERLAYS = 'OVERLAYS'

export const SCENES_HEADERS = [
  'scene_id',
  'scene_type', // Nodo | Narrativa
  'title',
  'prompt',
  'option_1',
  'option_1_next',
  'option_1_score',
  'option_2',
  'option_2_next',
  'option_2_score',
  'option_3',
  'option_3_next',
  'option_3_score',
  'continue_next',
  'competency',
  'difficulty',
  'requires_justification',

  // ✅ NUEVO: trazabilidad de media (para match Excel ↔ carpeta ↔ .bran)
  'media_source_name',
  'media_source_base',

  // diagnóstico
  'has_bubbles',
  'has_text_overlays',
] as const

export const OVERLAYS_HEADERS = [
  'scene_id',

  'overlay_id',
  'kind', // bubble | text

  'x',
  'y',
  'w',
  'h',
  'opacity',
  'fontSize',

  // text overlay
  'text',
  'fill',
  'stroke',
  'strokeWidth',

  // bubble overlay
  'bubbleColor',
  'bubbleBg',
  'bubbleTextColor',
  'tailSide',
  'tailOffset',
  'textAlign',
  'vAlign',
] as const

type SceneRow = Record<(typeof SCENES_HEADERS)[number], any>
type OverlayRow = Record<(typeof OVERLAYS_HEADERS)[number], any>

function toStr(v: any) {
  return String(v ?? '').trim()
}
function toNum(v: any) {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}
function toBoolYesNo(v: any) {
  const s = toStr(v).toLowerCase()
  return s === 'yes' || s === 'si' || s === 'sí' || s === 'true' || s === '1'
}
function boolToSiNo(v: any) {
  return v ? 'Sí' : 'No'
}

function stripPathAndExt(name: string) {
  const n = (name || '').trim()
  if (!n) return ''
  const last = n.split('/').pop()?.split('\\').pop() || n
  const dot = last.lastIndexOf('.')
  return dot > 0 ? last.slice(0, dot) : last
}

function isNarrativeType(raw: string) {
  const s = toStr(raw).toLowerCase()
  return s === 'narrative' || s === 'narrativa' || s === 'continue'
}

function modeToSceneType(sc: any): 'Narrativa' | 'Nodo' {
  const mode = (sc?.mode || 'choices') as string
  return mode === 'continue' ? 'Narrativa' : 'Nodo'
}

function safeId() {
  return crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2)
}

function getOverlays(sc: any): any[] {
  return Array.isArray(sc?.overlays) ? sc.overlays : []
}

function detectOverlayFlags(sc: any) {
  const ovs = getOverlays(sc)
  const hasBubbles = ovs.some(o => o?.kind === 'bubble')
  const hasText = ovs.some(o => o?.kind === 'text')
  return { hasBubbles, hasText }
}

/**
 * Exporta workbook con 2 hojas:
 * - ESCENAS: escenas existentes + media_source_* + flags overlays
 * - OVERLAYS: cada overlay bubble/text como fila
 */
export function downloadExcelFromScenario(scen: Scenario) {
  const sceneIds = Object.keys(scen.scenes || {})

  // --- ESCENAS
  const sceneRows: SceneRow[] = sceneIds.map(sceneId => {
    const sc: any = (scen.scenes as any)[sceneId]
    const type = modeToSceneType(sc)
    const flags = detectOverlayFlags(sc)

    const c1 = sc?.choices?.[0]
    const c2 = sc?.choices?.[1]
    const c3 = sc?.choices?.[2]

    return {
      scene_id: sceneId,
      scene_type: type,
      title: sc?.title || '',
      prompt: sc?.prompt || '',

      option_1: type === 'Nodo' ? (c1?.label || '') : '',
      option_1_next: type === 'Nodo' ? (c1?.nextSceneId || '') : '',
      option_1_score: type === 'Nodo' ? (c1?.scoreDelta ?? 0) : '',

      option_2: type === 'Nodo' ? (c2?.label || '') : '',
      option_2_next: type === 'Nodo' ? (c2?.nextSceneId || '') : '',
      option_2_score: type === 'Nodo' ? (c2?.scoreDelta ?? 0) : '',

      option_3: type === 'Nodo' ? (c3?.label || '') : '',
      option_3_next: type === 'Nodo' ? (c3?.nextSceneId || '') : '',
      option_3_score: type === 'Nodo' ? (c3?.scoreDelta ?? 0) : '',

      continue_next: type === 'Narrativa' ? (sc?.continueNextSceneId || '') : '',

      competency: sc?.competency || '',
      difficulty: sc?.difficulty || '',
      requires_justification: boolToSiNo(!!sc?.requiresJustification),

      // ✅ NUEVO
      media_source_name: sc?.mediaSourceName || '',
      media_source_base: sc?.mediaSourceBase || '',

      has_bubbles: flags.hasBubbles ? 'Sí' : 'No',
      has_text_overlays: flags.hasText ? 'Sí' : 'No',
    } satisfies SceneRow
  })

  const wsScenes = XLSX.utils.json_to_sheet(sceneRows, {
    header: Array.from(SCENES_HEADERS),
    skipHeader: false,
  })

  if (sceneRows.length === 0) {
    XLSX.utils.sheet_add_aoa(wsScenes, [Array.from(SCENES_HEADERS)], { origin: 'A1' })
  }

  // Dropdown scene_type (si tu Excel lo respeta)
  ;(wsScenes as any)['!dataValidation'] = [
    {
      sqref: 'B2:B1048576',
      type: 'list',
      allowBlank: true,
      showErrorMessage: true,
      errorTitle: 'Valor inválido',
      error: 'Selecciona "Narrativa" o "Nodo".',
      formula1: '"Narrativa,Nodo"',
    },
  ]

  ;(wsScenes as any)['!cols'] = [
    { wch: 18 }, // scene_id
    { wch: 14 }, // scene_type
    { wch: 22 }, // title
    { wch: 60 }, // prompt
    { wch: 28 }, { wch: 18 }, { wch: 12 },
    { wch: 28 }, { wch: 18 }, { wch: 12 },
    { wch: 28 }, { wch: 18 }, { wch: 12 },
    { wch: 18 }, // continue_next
    { wch: 18 }, // competency
    { wch: 10 }, // difficulty
    { wch: 20 }, // requires_justification
    { wch: 26 }, // media_source_name
    { wch: 20 }, // media_source_base
    { wch: 12 }, // has_bubbles
    { wch: 16 }, // has_text_overlays
  ]

  // --- OVERLAYS
  const overlayRows: OverlayRow[] = []
  for (const sceneId of sceneIds) {
    const sc: any = (scen.scenes as any)[sceneId]
    const ovs = getOverlays(sc)

    for (const o of ovs) {
      // Exportamos bubble/text (lo que estás usando ahora)
      if (o?.kind !== 'bubble' && o?.kind !== 'text') continue

      overlayRows.push({
        scene_id: sceneId,

        overlay_id: o.id || '',
        kind: o.kind,

        x: o.x ?? '',
        y: o.y ?? '',
        w: o.w ?? '',
        h: o.h ?? '',
        opacity: o.opacity ?? '',
        fontSize: o.fontSize ?? '',

        text: o.text ?? '',

        fill: o.fill ?? '',
        stroke: o.stroke ?? '',
        strokeWidth: o.strokeWidth ?? '',

        bubbleColor: o.bubbleColor ?? '',
        bubbleBg: o.bubbleBg ?? '',
        bubbleTextColor: o.bubbleTextColor ?? '',
        tailSide: o.tailSide ?? '',
        tailOffset: o.tailOffset ?? '',
        textAlign: o.textAlign ?? '',
        vAlign: o.vAlign ?? '',
      } satisfies OverlayRow)
    }
  }

  const wsOverlays = XLSX.utils.json_to_sheet(overlayRows, {
    header: Array.from(OVERLAYS_HEADERS),
    skipHeader: false,
  })
  if (overlayRows.length === 0) {
    XLSX.utils.sheet_add_aoa(wsOverlays, [Array.from(OVERLAYS_HEADERS)], { origin: 'A1' })
  }

  ;(wsOverlays as any)['!cols'] = [
    { wch: 18 }, // scene_id
    { wch: 18 }, // overlay_id
    { wch: 10 }, // kind
    { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, // x y w h
    { wch: 10 }, // opacity
    { wch: 10 }, // fontSize
    { wch: 60 }, // text
    { wch: 12 }, // fill
    { wch: 12 }, // stroke
    { wch: 12 }, // strokeWidth
    { wch: 12 }, // bubbleColor
    { wch: 12 }, // bubbleBg
    { wch: 14 }, // bubbleTextColor
    { wch: 10 }, // tailSide
    { wch: 10 }, // tailOffset
    { wch: 10 }, // textAlign
    { wch: 10 }, // vAlign
  ]

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, wsScenes, SHEET_SCENES)
  XLSX.utils.book_append_sheet(wb, wsOverlays, SHEET_OVERLAYS)
  XLSX.writeFile(wb, `escenas_y_overlays_${scen.id || 'escenario'}.xlsx`)
}

/**
 * Lee el Excel y devuelve filas de ambas hojas.
 */
export async function readExcelFile(
  file: File,
): Promise<{ sceneRows: SceneRow[]; overlayRows: OverlayRow[] }> {
  const buf = await file.arrayBuffer()
  const wb = XLSX.read(buf, { type: 'array' })

  const wsScenes = wb.Sheets[SHEET_SCENES]
  if (!wsScenes) throw new Error(`La hoja debe llamarse exactamente: ${SHEET_SCENES}`)

  const sceneRows = XLSX.utils.sheet_to_json<SceneRow>(wsScenes, { defval: '' })

  const wsOverlays = wb.Sheets[SHEET_OVERLAYS]
  const overlayRows = wsOverlays
    ? XLSX.utils.sheet_to_json<OverlayRow>(wsOverlays, { defval: '' })
    : []

  return { sceneRows, overlayRows }
}

/**
 * Aplica Excel al escenario:
 * - ESCENAS: sobrescribe prompt/opciones/mode (NO toca media/overlays)
 * - OVERLAYS: sobrescribe overlays bubble/text por escena (preservando rect/ellipse)
 */
export function applyExcelToScenario(
  prev: Scenario,
  payload: { sceneRows: SceneRow[]; overlayRows: OverlayRow[] },
  makeScene: (id: string) => Scene,
): Scenario {
  const scenes: Record<string, Scene> = { ...prev.scenes }
  let initialSceneId = prev.initialSceneId || ''

  // --- 1) aplicar escenas
  for (const r of payload.sceneRows) {
    const sceneId = toStr((r as any).scene_id)
    if (!sceneId) continue

    const narrative = isNarrativeType(toStr((r as any).scene_type))
    const prompt = String((r as any).prompt ?? '')
    const title = toStr((r as any).title)

    const existing = scenes[sceneId]
    const base: any = existing ? { ...existing } : makeScene(sceneId)

    base.title = title || base.title || sceneId
    base.prompt = prompt

    base.competency = toStr((r as any).competency) || base.competency
    base.difficulty = toStr((r as any).difficulty) || base.difficulty
    base.requiresJustification = toBoolYesNo((r as any).requires_justification)

    // ✅ NUEVO: trae trazabilidad de media desde Excel → escena → .bran
    base.mediaSourceName = toStr((r as any).media_source_name) || base.mediaSourceName || ''
    base.mediaSourceBase = toStr((r as any).media_source_base) || base.mediaSourceBase || ''

    // Si el usuario no llenó media_source_base pero sí media_source_name, derivamos base
    if (!base.mediaSourceBase && base.mediaSourceName) {
      base.mediaSourceBase = stripPathAndExt(base.mediaSourceName)
    }

    if (narrative) {
      base.mode = 'continue'
      base.choices = []
      base.continueLabel = 'Siguiente'
      base.continueNextSceneId = toStr((r as any).continue_next) || null
    } else {
      base.mode = 'choices'

      const mkChoice = (idx: 1 | 2 | 3): Choice => ({
        id: safeId(),
        label: String((r as any)[`option_${idx}`] ?? ''),
        nextSceneId: toStr((r as any)[`option_${idx}_next`]) || null,
        scoreDelta: toNum((r as any)[`option_${idx}_score`]),
      })

      base.choices = [mkChoice(1), mkChoice(2), mkChoice(3)]
      base.continueLabel = undefined
      base.continueNextSceneId = undefined
    }

    scenes[sceneId] = base
    if (!initialSceneId) initialSceneId = sceneId
  }

  // --- 2) aplicar overlays bubble/text por escena
  const byScene = new Map<string, OverlayRow[]>()
  for (const orow of payload.overlayRows) {
    const sid = toStr((orow as any).scene_id)
    if (!sid) continue
    if (!byScene.has(sid)) byScene.set(sid, [])
    byScene.get(sid)!.push(orow)
  }

  for (const [sceneId, rows] of byScene.entries()) {
    const existing = scenes[sceneId]
    const base: any = existing ? { ...existing } : makeScene(sceneId)

    const currentOverlays: any[] = Array.isArray(base.overlays) ? base.overlays : []

    // preserva overlays que NO sean bubble/text
    const keep = currentOverlays.filter(o => o?.kind !== 'bubble' && o?.kind !== 'text')

    const rebuilt = rows
      .map(r => {
        const kind = toStr((r as any).kind).toLowerCase()
        if (kind !== 'bubble' && kind !== 'text') return null

        const ov: any = {
          id: toStr((r as any).overlay_id) || safeId(),
          kind,

          x: toNum((r as any).x),
          y: toNum((r as any).y),
          w: toNum((r as any).w),
          h: toNum((r as any).h),
          opacity: (r as any).opacity === '' ? 1 : Number((r as any).opacity),
          fontSize: (r as any).fontSize === '' ? undefined : Number((r as any).fontSize),

          text: String((r as any).text ?? ''),
        }

        if (kind === 'text') {
          ov.fill = toStr((r as any).fill) || '#00000000'
          ov.stroke = toStr((r as any).stroke) || '#111827'
          ov.strokeWidth = (r as any).strokeWidth === '' ? 2 : Number((r as any).strokeWidth)
          return ov
        }

        ov.bubbleColor = toStr((r as any).bubbleColor) || '#111827'
        ov.bubbleBg = toStr((r as any).bubbleBg) || '#ffffffcc'
        ov.bubbleTextColor = toStr((r as any).bubbleTextColor) || '#111827'
        ov.tailSide = toStr((r as any).tailSide) || 'left'
        ov.tailOffset = (r as any).tailOffset === '' ? 0.5 : Number((r as any).tailOffset)
        ov.textAlign = toStr((r as any).textAlign) || 'center'
        ov.vAlign = toStr((r as any).vAlign) || 'center'
        return ov
      })
      .filter(Boolean)

    base.overlays = [...keep, ...rebuilt]
    scenes[sceneId] = base
    if (!initialSceneId) initialSceneId = sceneId
  }

  return { ...prev, scenes, initialSceneId }
}
