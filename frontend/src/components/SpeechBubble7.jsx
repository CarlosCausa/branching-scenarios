// SpeechBubble7.jsx
import React from 'react';

const SpeechBubble7 = ({ width = 100, height = 100, color = "currentColor" }) => (
  <svg width={width} height={height} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path 
      d="M50 5C25.1 5 5 22.9 5 45C5 59.8 13 72.9 25.5 80.5L20 95L38.5 83.5C42.1 84.5 46 85 50 85C74.9 85 95 67.1 95 45C95 22.9 74.9 5 50 5Z" 
      stroke={color} 
      strokeWidth="3" 
      fill="white"
    />
  </svg>
);

export default SpeechBubble7;