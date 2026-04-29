// SpeechBubble3.jsx
import React from 'react';

const SpeechBubble3 = ({ width = 100, height = 100, color = "currentColor" }) => (
  <svg width={width} height={height} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path 
      d="M25 80C14 80 5 71 5 60C5 56 6 52 8 49C6 45 5 41 5 37C5 23 16 12 30 12C32 12 34 12.3 36 12.8C40 5.5 48 0 58 0C70 0 80 8 83 19C89 20 95 25 95 32C95 37 92 41 88 44C94 48 98 55 98 62C98 75 85 85 70 85H60L45 98L48 85H25Z" 
      stroke={color} 
      strokeWidth="3" 
      fill="white"
    />
    <circle cx="30" cy="92" r="3" fill={color} />
    <circle cx="22" cy="98" r="2" fill={color} />
  </svg>
);

export default SpeechBubble3;