import type { Asset, Choice, Scene } from '../types'
import OverlayEditor from './OverlayEditor'

type BubbleTheme = {
  bubbleColor: string
  bubbleTextColor: string
  bubbleBg: string
}

type Props = {
  scene: Scene
  onChange: (s: Scene) => void
  assets: Asset[]
  sceneIdOptions: string[]  // para el select de siguiente escena

  // ✅ NUEVO: callback para aplicar tema a todas las escenas (lo implementa ScenarioEditor)
  onApplyBubbleThemeGlobal?: (
    theme: Partial<BubbleTheme>,
    scope: 'scene' | 'all'
  ) => void
}

export default function SceneEditor({
  scene,
  onChange,
  assets,
  sceneIdOptions,
  onApplyBubbleThemeGlobal,
}: Props) {
  function update<K extends keyof Scene>(key: K, value: Scene[K]) {
    onChange({ ...scene, [key]: value })
  }

  function updateMedia(partial: Partial<Scene['media']>) {
    update('media', { ...scene.media, ...partial })
  }

  function updateChoice(index: 0 | 1 | 2, patch: Partial<Choice>) {
    const next = [...(scene.choices as any)] as [Choice, Choice, Choice]
    next[index] = { ...(next[index] as any), ...patch }
    update('choices', next as any)
  }

  const assetOptions = assets.map(a => ({
    value: a.url,
    label: `${a.type.toUpperCase()} — ${a.filename}`,
  }))

  const mode = ((scene as any).mode || 'choices') as 'choices' | 'continue'

  function mkChoice(): Choice {
    return {
      id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2),
      label: 'Opción',
      nextSceneId: null,
      scoreDelta: 0,
    }
  }

  function setMode(nextMode: 'choices' | 'continue') {
    if (nextMode === 'continue') {
      // escena narrativa: sin opciones, solo "Siguiente"
      onChange({
        ...(scene as any),
        mode: 'continue',
        choices: [],
        continueLabel: (scene as any).continueLabel || 'Siguiente',
        continueNextSceneId: (scene as any).continueNextSceneId || null,
      })
      return
    }

    // escena de decisión: aseguramos 3 opciones
    const current = (scene.choices as any) as Choice[]
    const hasAtLeastOne = Array.isArray(current) && current.length > 0
    const fixed3 = hasAtLeastOne
      ? [
          current[0] || mkChoice(),
          current[1] || mkChoice(),
          current[2] || mkChoice(),
        ]
      : [mkChoice(), mkChoice(), mkChoice()]

    onChange({
      ...(scene as any),
      mode: 'choices',
      choices: fixed3,
    })
  }

  return (
    <div>
      {/* META: ID / Título / Medio / Asset */}
      <div className="scene-meta-grid">
        <div>
          <label className="label">ID</label>
          <input
            value={scene.id}
            onChange={e => update('id', e.target.value)}
          />
        </div>

        <div>
          <label className="label">Título</label>
          <input
            value={scene.title}
            onChange={e => update('title', e.target.value)}
          />
        </div>

        <div>
          <label className="label">Medio</label>
          <select
            value={scene.media.type}
            onChange={e =>
              updateMedia({ type: e.target.value as 'image' | 'video' })
            }
          >
            <option value="image">Imagen</option>
            <option value="video">Video</option>
          </select>
        </div>

        <div>
          <label className="label">Archivo</label>
          <select
            value={scene.media.assetId}
            onChange={e => updateMedia({ assetId: e.target.value })}
          >
            <option value="">Selecciona asset…</option>
            {assetOptions.map(opt => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* ✅ NUEVO: MODO */}
        <div>
          <label className="label">Modo</label>
          <select
            value={mode}
            onChange={e => setMode(e.target.value as any)}
          >
            <option value="choices">Decisión (opciones)</option>
            <option value="continue">Narrativa (Siguiente)</option>
          </select>
        </div>
      </div>

      {/* OVERLAYS + MEDIA */}
      {scene.media.assetId && (
        <div className="media-section">
          <OverlayEditor
            mediaType={scene.media.type}
            mediaUrl={scene.media.assetId}
            overlays={((scene as any).overlays || []) as any}
            onChange={next => update('overlays' as any, next as any)}

            // ✅ NUEVO: permite que el botón del OverlayEditor aplique a todas las escenas
            onApplyBubbleThemeGlobal={onApplyBubbleThemeGlobal}
          />
        </div>
      )}

      {/* PREGUNTA */}
      <div style={{ marginTop: 16 }}>
        <label className="label">Pregunta / consigna</label>
        <textarea
          value={scene.prompt}
          onChange={e => update('prompt', e.target.value)}
        />
      </div>

      {/* ✅ OPCIONES o NARRATIVA */}
      {mode === 'choices' ? (
        <div className="scene-options">
          <div className="scene-options-grid">
            {[0, 1, 2].map(i => {
              const idx = i as 0 | 1 | 2
              const c = (scene.choices as any)?.[idx] as Choice

              return (
                <div key={idx} className="scene-option-card">
                  <div className="small" style={{ marginBottom: 4 }}>
                    <strong>Opción {idx + 1}</strong>
                  </div>

                  <div style={{ marginBottom: 6 }}>
                    <label className="label">Texto del botón</label>
                    <input
                      value={c?.label || ''}
                      onChange={e =>
                        updateChoice(idx, { label: e.target.value })
                      }
                    />
                  </div>

                  <div style={{ marginBottom: 6 }}>
                    <label className="label">Siguiente escena</label>
                    <select
                      value={c?.nextSceneId || ''}
                      onChange={e =>
                        updateChoice(idx, {
                          nextSceneId: e.target.value || null,
                        })
                      }
                    >
                      <option value="">Fin (sin siguiente)</option>
                      {sceneIdOptions.map(id => (
                        <option key={id} value={id}>
                          {id}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: 6,
                    }}
                  >
                    <div>
                      <label className="label">Δ puntaje</label>
                      <input
                        type="number"
                        value={c?.scoreDelta ?? 0}
                        onChange={e =>
                          updateChoice(idx, {
                            scoreDelta: parseInt(e.target.value || '0', 10),
                          })
                        }
                      />
                    </div>
                    <div>
                      <label className="label">Feedback (opcional)</label>
                      <input
                        value={c?.feedback || ''}
                        onChange={e =>
                          updateChoice(idx, { feedback: e.target.value })
                        }
                      />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ) : (
        <div style={{ marginTop: 12 }}>
          <div className="scene-options-grid">
            <div className="scene-option-card">
              <div className="small" style={{ marginBottom: 6 }}>
                <strong>Botón “Siguiente”</strong>
              </div>

              <div style={{ marginBottom: 6 }}>
                <label className="label">Texto del botón</label>
                <input
                  value={(scene as any).continueLabel || 'Siguiente'}
                  onChange={e =>
                    onChange({
                      ...(scene as any),
                      continueLabel: e.target.value,
                    })
                  }
                />
              </div>

              <div style={{ marginBottom: 6 }}>
                <label className="label">Siguiente escena</label>
                <select
                  value={(scene as any).continueNextSceneId || ''}
                  onChange={e =>
                    onChange({
                      ...(scene as any),
                      continueNextSceneId: e.target.value || null,
                    })
                  }
                >
                  <option value="">Fin (sin siguiente)</option>
                  {sceneIdOptions.map(id => (
                    <option key={id} value={id}>
                      {id}
                    </option>
                  ))}
                </select>
              </div>

              <div className="small muted">
                Esta escena no muestra 3 opciones; solo avanza con “Siguiente”.
              </div>
            </div>
          </div>
        </div>
      )}

      <div style={{ marginTop: 12 }}>
        <label className="label">
          <input
            type="checkbox"
            checked={!!scene.end}
            onChange={e => update('end', e.target.checked)}
            style={{ marginRight: 6 }}
          />
          Fin si llego aquí
        </label>
      </div>
    </div>
  )
}

/* helper para escenario nuevo */
export function makeEmptyScene(id: string): Scene {
  const mkChoice = (): Choice => ({
    id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2),
    label: 'Opción',
    nextSceneId: null,
    scoreDelta: 0,
  })

  return {
    id,
    title: 'Nueva escena',
    media: { type: 'image', assetId: '' },
    prompt: '¿Qué haces?',
    choices: [mkChoice(), mkChoice(), mkChoice()],
    end: false,
    overlays: [],
    // ✅ defaults para el modo narrativo (aunque no estén tipados aún)
    ...({
      mode: 'choices',
      continueLabel: 'Siguiente',
      continueNextSceneId: null,
    } as any),
  }
}
