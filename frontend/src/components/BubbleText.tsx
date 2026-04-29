import React, { useLayoutEffect, useMemo, useRef, useState } from "react";

function clamp(min: number, v: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

type Props = {
  text: string;
  width: number;
  height: number;
  // estilo
  color?: string;
  align?: "left" | "center" | "right" | "justify";
  vAlign?: "top" | "center" | "bottom";
  fontFamily?: string;
  fontWeight?: number | string;
  // sizing
  baseFontSize?: number; // preferido
  minFontSize?: number;  // nunca bajar más
  lineHeight?: number;
};

export default function BubbleText({
  text,
  width,
  height,
  color = "#111827",
  align = "center",
  vAlign = "center",
  fontFamily = "system-ui, -apple-system, Segoe UI, Roboto, Arial",
  fontWeight = 800,
  baseFontSize = 18,
  minFontSize = 11,
  lineHeight = 1.22,
}: Props) {
  const pad = useMemo(() => clamp(10, Math.min(width, height) * 0.14, 26), [width, height]);

  const innerW = Math.max(10, width - pad * 2);
  const innerH = Math.max(10, height - pad * 2);

  const [fontSize, setFontSize] = useState(baseFontSize);
  const ref = useRef<HTMLDivElement | null>(null);

  // Auto-fit: si se desborda, baja font hasta que quepa
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;

    // reset
    let fs = baseFontSize;
    el.style.fontSize = `${fs}px`;

    // si cabe, listo
    const fits = () => el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth;

    // baja hasta que quepa o llegue al mínimo
    while (!fits() && fs > minFontSize) {
      fs -= 1;
      el.style.fontSize = `${fs}px`;
    }

    setFontSize(fs);
  }, [text, innerW, innerH, baseFontSize, minFontSize]);

  const alignItems =
    vAlign === "top" ? "flex-start" : vAlign === "bottom" ? "flex-end" : "center";

  return (
    <div
      style={{
        position: "absolute",
        left: pad,
        top: pad,
        width: innerW,
        height: innerH,
        display: "flex",
        alignItems,
        justifyContent: "center",
        textAlign: align,
        textJustify: align === "justify" ? "inter-word" : undefined,
        hyphens: "auto",
        color,
        fontFamily,
        fontWeight,
        lineHeight,
        overflow: "hidden",
        boxSizing: "border-box",
        whiteSpace: "pre-wrap",
        overflowWrap: "anywhere",
        wordBreak: "break-word",
        textShadow: "0 1px 2px rgba(0,0,0,.35)",
        pointerEvents: "none",
      }}
    >
      <div
        ref={ref}
        style={{
          width: "100%",
          maxHeight: "100%",
          fontSize,
        }}
      >
        {text}
      </div>
    </div>
  );
}
