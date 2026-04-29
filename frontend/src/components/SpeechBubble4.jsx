// SpeechBubble4.jsx
import React from 'react';

const SpeechBubble4 = ({ width = 100, height = 100, color = "red" }) => (
  <svg width={width} height={height} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path 
      d="M10 30 L25 25 L20 10 L40 15 L50 0 L60 15 L80 10 L75 25 L90 30 L75 45 L95 60 L75 70 L80 85 L60 75 L50 95 L40 75 L20 85 L25 70 L5 60 L25 45 Z" 
      stroke={color} 
      strokeWidth="3"
      fill="white"
    />
  </svg>
);

export default SpeechBubble4;