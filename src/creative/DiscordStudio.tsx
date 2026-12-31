import React from 'react';
import { ArrowRight } from 'lucide-react';
import { DISCORD_PRESETS } from './types';

interface DiscordStudioProps {
  onSelectPreset: (presetId: string, label: string) => void;
}

export const DiscordStudio: React.FC<DiscordStudioProps> = ({ onSelectPreset }) => {
  return (
    <div className="studio-scroll h-full overflow-y-auto bg-[#050507] text-white">
      <div className="mx-auto max-w-6xl px-5 py-7 sm:px-8">
        <div className="border-b border-white/10 pb-6">
          <p className="text-xs font-medium tracking-wider text-zinc-400">Discord Design Studio</p>
          <h2 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
            Pixel-exact templates for your server and bot.
          </h2>
          <p className="mt-1 text-xs text-zinc-400">
            Select any format below to open it directly inside the layered editor with transparent PNG and custom dimension support.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {DISCORD_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelectPreset(preset.id, preset.label)}
              className="group flex flex-col justify-between overflow-hidden rounded-xl border border-white/10 bg-[#0d0e12] text-left transition-colors hover:border-white/35"
            >
              <div className="flex aspect-video items-center justify-center bg-gradient-to-br from-[#08080b] via-[#13141a] to-[#20222d] p-6">
                <div
                  className="flex flex-col items-center justify-center rounded-lg border border-white/25 bg-white/5 px-4 py-3 text-center transition-transform group-hover:scale-105"
                  style={{
                    width: preset.width >= preset.height ? '82%' : '46%',
                    aspectRatio: `${preset.width} / ${preset.height}`,
                    maxHeight: '100%',
                  }}
                >
                  <span className="font-mono-num text-[11px] font-semibold text-white">
                    {preset.width} × {preset.height}
                  </span>
                  <span className="mt-0.5 text-[10px] text-zinc-400">{preset.ratio}</span>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-white/10 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">{preset.label}</p>
                  <p className="text-[11px] text-zinc-500">Editable layers · PNG / JPG</p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:text-white" />
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
