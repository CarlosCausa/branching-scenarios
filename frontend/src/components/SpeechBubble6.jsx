// SpeechBubble6.jsx
import React from 'react';

const SpeechBubble6 = ({ width = 120, height = 100, color = "#FFD700" }) => (
  <svg width={width} height={height} viewBox="0 0 120 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    {/* Sombra o Borde grueso offset */}
    <rect x="5" y="5" width="110" height="70" rx="10" fill="black" />
    {/* Cuerpo principal */}
    <path 
      d="M0 10C0 4.5 4.5 0 10 0H110C115.5 0 120 4.5 120 10V70C120 75.5 115.5 80 110 80H80L90 95L60 80H10C4.5 80 0 75.5 0 70V10Z" 
      fill={color} 
      stroke="black" 
      strokeWidth="2"
    />
    {/* Comillas decorativas */}
    <path d="M10 15H15V25H10V15ZM20 15H25V25H20V15Z" fill="black"/>
  </svg>
);

export default SpeechBubble6;