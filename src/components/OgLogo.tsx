import React from 'react';

interface OgLogoProps {
  size?: number;
  className?: string;
}

/**
 * Custom geometric isometric block logo mark for OG STUDIO MC
 */
export const OgLogoMark: React.FC<OgLogoProps> = ({ size = 34, className = '' }) => {
  const uid = React.useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`ogTop_${uid}`} x1="8" y1="6" x2="40" y2="20" gradientUnits="userSpaceOnUse">
          <stop stopColor="#c084fc" />
          <stop offset="1" stopColor="#60a5fa" />
        </linearGradient>
        <linearGradient id={`ogLeft_${uid}`} x1="6" y1="15" x2="24" y2="42" gradientUnits="userSpaceOnUse">
          <stop stopColor="#7c3aed" />
          <stop offset="1" stopColor="#4c1d95" />
        </linearGradient>
        <linearGradient id={`ogRight_${uid}`} x1="24" y1="24" x2="42" y2="38" gradientUnits="userSpaceOnUse">
          <stop stopColor="#2563eb" />
          <stop offset="1" stopColor="#0ea5e9" />
        </linearGradient>
      </defs>

      {/* Outer subtle beveled backing */}
      <rect x="2" y="2" width="44" height="44" rx="11" fill="#111522" stroke="rgba(139,92,246,0.38)" strokeWidth="1.5" />

      {/* Isometric voxel cube */}
      <path d="M24 8L38 16L24 24L10 16L24 8Z" fill={`url(#ogTop_${uid})`} />
      <path d="M10 16L24 24V40L10 32V16Z" fill={`url(#ogLeft_${uid})`} />
      <path d="M38 16L24 24V40L38 32V16Z" fill={`url(#ogRight_${uid})`} />

      {/* Stylized pixel visor / G-cut accent on faces */}
      <path d="M14 23L20 26.5V30.5L14 27V23Z" fill="#080a10" fillOpacity="0.6" />
      <path d="M34 23L28 26.5V30.5L34 27V23Z" fill="#080a10" fillOpacity="0.52" />
      <path d="M20 27.5L22 28.6V30.6L20 29.5V27.5Z" fill="#e0e7ff" />
      <path d="M28 27.5L26 28.6V30.6L28 29.5V27.5Z" fill="#bae6fd" />

      {/* Crisp highlight ridge */}
      <path d="M24 24V40" stroke="rgba(255,255,255,0.45)" strokeWidth="1.1" />
      <path d="M10 16L24 24L38 16" stroke="rgba(255,255,255,0.55)" strokeWidth="1.1" />
    </svg>
  );
};
