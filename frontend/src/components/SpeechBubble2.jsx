// SpeechBubble2.jsx
import React from 'react';

const SpeechBubble2 = ({ width = 100, height = 100, color = "#007bff" }) => (
  <svg width={width} height={height} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path 
      d="M50 10C77.6 10 100 25.7 100 45C100 64.3 77.6 80 50 80C45.5 80 41.1 79.6 36.9 78.9L15 90L18.6 70.3C7.3 64.3 0 55.2 0 45C0 25.7 22.4 10 50 10Z" 
      fill={color} 
    />
  </svg>
);

export default SpeechBubble2;