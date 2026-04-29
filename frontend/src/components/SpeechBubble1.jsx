// SpeechBubble1.jsx
import React from 'react';

const SpeechBubble1 = ({ width = 100, height = 100, color = "currentColor" }) => (
  <svg width={width} height={height} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path 
      d="M10 10H90C95.5 10 100 14.5 100 20V70C100 75.5 95.5 80 90 80H30L10 95V80H10C4.5 80 0 75.5 0 70V20C0 14.5 4.5 10 10 10Z" 
      stroke={color} 
      strokeWidth="3"
      fill="white" // Cambia a "transparent" si solo quieres borde
    />
  </svg>
);

export default SpeechBubble1;