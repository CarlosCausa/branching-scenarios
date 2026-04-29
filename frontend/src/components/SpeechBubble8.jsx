// SpeechBubble8.jsx
import React from 'react';

const SpeechBubble8 = ({ width = 100, height = 100, color = "white", bg = "#008080" }) => (
  <svg width={width} height={height} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    {/* Fondo opcional para simular la imagen azul */}
    <rect width="100" height="100" fill={bg} rx="10"/>
    <path 
      d="M10 20C10 14.5 14.5 10 20 10H80C85.5 10 90 14.5 90 20V60C90 65.5 85.5 70 80 70H30C25 70 20 75 15 85C18 75 15 70 15 70H10C4.5 70 0 65.5 0 60V20Z" 
      fill={color} 
      transform="translate(5, 5)"
    />
  </svg>
);

export default SpeechBubble8;