import React from "react";

export default function SpeechBubbleRect({
  width = 200,
  height = 120,
  color = "currentColor",
  bg = "rgba(255,255,255,0.85)",
  radius = 16,
  tailSide = "left",     // left | right | top | bottom
  tailOffset = 0.5,      // 0..1
  tailSize = 18,
  strokeWidth = 3,
}) {
  const W = Number(width) || 200;
  const H = Number(height) || 120;

  const t = Math.max(0, Math.min(1, Number(tailOffset ?? 0.5)));

  // espacio reservado para la cola
  const pad = tailSize + strokeWidth + 2;

  // rect "útil"
  const rect = (() => {
    if (tailSide === "left")
      return { x: pad, y: strokeWidth, w: W - pad - strokeWidth, h: H - 2 * strokeWidth };
    if (tailSide === "right")
      return { x: strokeWidth, y: strokeWidth, w: W - pad - strokeWidth, h: H - 2 * strokeWidth };
    if (tailSide === "top")
      return { x: strokeWidth, y: pad, w: W - 2 * strokeWidth, h: H - pad - strokeWidth };
    return { x: strokeWidth, y: strokeWidth, w: W - 2 * strokeWidth, h: H - pad - strokeWidth };
  })();

  const r = Math.max(0, Math.min(radius, Math.min(rect.w, rect.h) / 2));

  // helpers
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, u) => a + (b - a) * u;

  // Punto medio del pico en el borde elegido
  function tailMid() {
    if (tailSide === "left" || tailSide === "right") {
      const y = rect.y + t * rect.h;
      return { x: tailSide === "left" ? rect.x : rect.x + rect.w, y };
    } else {
      const x = rect.x + t * rect.w;
      return { x, y: tailSide === "top" ? rect.y : rect.y + rect.h };
    }
  }

  // Base del pico (dos puntos) y punta
  function tailGeom() {
    const mid = tailMid();

    if (tailSide === "left" || tailSide === "right") {
      const y1 = clamp(mid.y - tailSize * 0.55, rect.y + r + 1, rect.y + rect.h - r - 1);
      const y2 = clamp(mid.y + tailSize * 0.55, rect.y + r + 1, rect.y + rect.h - r - 1);
      const xTip = tailSide === "left" ? mid.x - tailSize : mid.x + tailSize;
      return {
        base1: { x: mid.x, y: y1 },
        base2: { x: mid.x, y: y2 },
        tip: { x: xTip, y: mid.y },
      };
    } else {
      const x1 = clamp(mid.x - tailSize * 0.55, rect.x + r + 1, rect.x + rect.w - r - 1);
      const x2 = clamp(mid.x + tailSize * 0.55, rect.x + r + 1, rect.x + rect.w - r - 1);
      const yTip = tailSide === "top" ? mid.y - tailSize : mid.y + tailSize;
      return {
        base1: { x: x1, y: mid.y },
        base2: { x: x2, y: mid.y },
        tip: { x: mid.x, y: yTip },
      };
    }
  }

  // Construye un path del rect redondeado, pero "corta" el lado del pico e inserta triángulo
  function buildPath() {
    const { x, y, w, h } = rect;
    const g = tailGeom();

    // corners
    const x0 = x, x1 = x + w;
    const y0 = y, y1 = y + h;

    // vamos recorriendo en sentido horario desde esquina sup-izq (después del radio)
    // y cuando estemos en el lado del pico, insertamos base1 -> tip -> base2
    // Lados:
    // top:    (x0+r,y0) -> (x1-r,y0)
    // right:  (x1,y0+r) -> (x1,y1-r)
    // bottom: (x1-r,y1) -> (x0+r,y1)
    // left:   (x0,y1-r) -> (x0,y0+r)

    const parts = [];

    // move to start (top-left after radius)
    parts.push(`M ${x0 + r} ${y0}`);

    // TOP side (insert if tailSide=top)
    if (tailSide === "top") {
      const a = clamp(g.base1.x, x0 + r + 1, x1 - r - 1);
      const b = clamp(g.base2.x, x0 + r + 1, x1 - r - 1);
      const leftBase = Math.min(a, b);
      const rightBase = Math.max(a, b);

      parts.push(`L ${leftBase} ${y0}`);
      parts.push(`L ${g.tip.x} ${g.tip.y}`);
      parts.push(`L ${rightBase} ${y0}`);
      parts.push(`L ${x1 - r} ${y0}`);
    } else {
      parts.push(`L ${x1 - r} ${y0}`);
    }

    // top-right corner
    parts.push(`Q ${x1} ${y0} ${x1} ${y0 + r}`);

    // RIGHT side (insert if tailSide=right)
    if (tailSide === "right") {
      const a = clamp(g.base1.y, y0 + r + 1, y1 - r - 1);
      const b = clamp(g.base2.y, y0 + r + 1, y1 - r - 1);
      const topBase = Math.min(a, b);
      const botBase = Math.max(a, b);

      parts.push(`L ${x1} ${topBase}`);
      parts.push(`L ${g.tip.x} ${g.tip.y}`);
      parts.push(`L ${x1} ${botBase}`);
      parts.push(`L ${x1} ${y1 - r}`);
    } else {
      parts.push(`L ${x1} ${y1 - r}`);
    }

    // bottom-right corner
    parts.push(`Q ${x1} ${y1} ${x1 - r} ${y1}`);

    // BOTTOM side (insert if tailSide=bottom)
    if (tailSide === "bottom") {
      const a = clamp(g.base1.x, x0 + r + 1, x1 - r - 1);
      const b = clamp(g.base2.x, x0 + r + 1, x1 - r - 1);
      const leftBase = Math.min(a, b);
      const rightBase = Math.max(a, b);

      parts.push(`L ${rightBase} ${y1}`);
      parts.push(`L ${g.tip.x} ${g.tip.y}`);
      parts.push(`L ${leftBase} ${y1}`);
      parts.push(`L ${x0 + r} ${y1}`);
    } else {
      parts.push(`L ${x0 + r} ${y1}`);
    }

    // bottom-left corner
    parts.push(`Q ${x0} ${y1} ${x0} ${y1 - r}`);

    // LEFT side (insert if tailSide=left)
    if (tailSide === "left") {
      const a = clamp(g.base1.y, y0 + r + 1, y1 - r - 1);
      const b = clamp(g.base2.y, y0 + r + 1, y1 - r - 1);
      const topBase = Math.min(a, b);
      const botBase = Math.max(a, b);

      parts.push(`L ${x0} ${botBase}`);
      parts.push(`L ${g.tip.x} ${g.tip.y}`);
      parts.push(`L ${x0} ${topBase}`);
      parts.push(`L ${x0} ${y0 + r}`);
    } else {
      parts.push(`L ${x0} ${y0 + r}`);
    }

    // top-left corner
    parts.push(`Q ${x0} ${y0} ${x0 + r} ${y0}`);

    parts.push(`Z`);
    return parts.join(" ");
  }

  const d = buildPath();

  return (
    <svg
      width={W}
      height={H}
      viewBox={`0 0 ${W} ${H}`}
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d={d}
        fill={bg}
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
    </svg>
  );
}
