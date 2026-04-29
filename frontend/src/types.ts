// Tipos básicos
export type MediaType = 'video' | 'image'
export type OverlayKind = 'rect' | 'ellipse' | 'text' | 'bubble'

// Assets subidos (imagen / video)
export interface Asset {
  id: string
  type: MediaType
  filename: string
  url: string
  width?: number
  height?: number
  durationSec?: number
}

// Opciones de cada escena (3 por escena)
export interface Choice {
  id: string
  label: string
  nextSceneId: string | null
  scoreDelta: number
  feedback?: string
}

// Overlays que se dibujan encima del medio
export interface Overlay {
  id: string
  kind: OverlayKind

  // coordenadas normalizadas 0..1 (relativas al tamaño visible del medio)
  x: number
  y: number
  w: number
  h: number

  // — Para texto / shapes —
  text?: string
  fill?: string          // e.g. '#ffffff00' (transparente) o 'rgba(...)'
  stroke?: string        // color del borde
  strokeWidth?: number   // grosor del borde
  opacity?: number       // 0..1
  fontSize?: number      // px relativos al contenedor

  // — Para burbujas de llamada —
  // qué componente usar: SpeechBubble1..8
  bubbleType?: number    // 1..8
  bubbleColor?: string   // color principal (se pasa como "color")
  bubbleBg?: string      // fondo opcional (se pasa como "bg")
  bubbleTextColor?: string;
}

// Una escena del branching
export interface Scene {
  id: string
  title: string
  media: { type: MediaType; assetId: string }
  prompt: string
  choices: [Choice, Choice, Choice]
  end?: boolean
  overlays?: Overlay[]   // figuras / texto / burbujas encima del medio
}

// Escenario completo
export interface Scenario {
  id: string
  name: string
  description?: string
  initialSceneId: string
  scenes: Record<string, Scene>
  version?: string
}
