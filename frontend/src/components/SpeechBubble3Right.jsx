import React from "react";
import Bubble3 from "./SpeechBubble3.jsx";

export default function SpeechBubble3Right(props) {
  // renderiza la Bubble3 normal y la espeja
  return (
    <div style={{ width: props.width || "100%", height: props.height || "100%", transform: "scaleX(-1)" }}>
      <div style={{ transform: "scaleX(-1)" }}>
        {/* doble flip para que el texto (si hay) no quede espejado;
            en tu caso el texto lo pones encima en Player/Editor, así que esto es opcional */}
        <Bubble3 {...props} />
      </div>
    </div>
  );
}
