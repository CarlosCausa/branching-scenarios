// SpeechBubble5.jsx
import React from 'react';

const SpeechBubble5 = ({ width = 100, height = 100, color = "black" }) => (
  <svg width={width} height={height} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path 
      d="M5 10 H95 V75 H60 L40 90 V75 H5 V10 Z" 
      stroke={color} 
      strokeWidth="3"
      strokeLinejoin="round"
      fill="white"
    />
  </svg>
);

export default SpeechBubble5;