import React from 'react';
import { OgLogoMark } from './OgLogo';

interface LoadingScreenProps {
  visible: boolean;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ visible }) => {
  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#080a10] text-slate-100 transition-opacity duration-300"
      role="status"
      aria-label="Loading OG STUDIO MC"
    >
      {/* Subtle radial ambient glow */}
      <div
        className="pointer-events-none absolute h-[420px] w-[420px] rounded-full opacity-25"
        style={{
          background:
            'radial-gradient(circle, rgba(139,92,246,0.55) 0%, rgba(59,130,246,0.22) 45%, rgba(8,10,16,0) 75%)',
        }}
      />

      <div className="relative flex flex-col items-center gap-5 px-6 text-center">
        <div className="animate-cube-float">
          <OgLogoMark size={72} />
        </div>

        <div className="space-y-1.5">
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            OG STUDIO <span className="bg-gradient-to-r from-violet-400 to-sky-400 bg-clip-text text-transparent">MC</span>
          </h1>
          <p className="text-sm font-medium text-slate-400">
            Your Minecraft Skin. Your Pose. Your Thumbnail.
          </p>
        </div>

        <div className="mt-2 h-1 w-52 overflow-hidden rounded-full bg-slate-800/80">
          <div className="animate-bar-progress h-full w-full rounded-full bg-gradient-to-r from-violet-500 via-purple-400 to-sky-400" />
        </div>

        <p className="mt-3 text-xs tracking-wide text-slate-500">
          Developed by <span className="font-semibold text-slate-300">OG CODES</span>
        </p>
      </div>
    </div>
  );
};
