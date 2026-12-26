import { useEffect, useRef, useState } from 'react';
import { Pause, Play, RefreshCw, Box, Square } from 'lucide-react';
import { BoxArtMode, GameEntry, SystemEntry } from '../types';

interface MediaPreviewProps {
  game: GameEntry;
  system: SystemEntry;
  boxArtMode: BoxArtMode;
  onChangeBoxArtMode: (mode: BoxArtMode) => void;
  scanlines: boolean;
  autoplay: boolean;
  onScrapeComplete: (gameId: string) => void;
}

export function MediaPreview({
  game,
  system,
  boxArtMode,
  onChangeBoxArtMode,
  scanlines,
  autoplay,
  onScrapeComplete,
}: MediaPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [activeShot, setActiveShot] = useState<'video' | 'shot1' | 'shot2' | 'shot3'>('video');
  const [playing, setPlaying] = useState(autoplay);
  const [scraping, setScraping] = useState(false);

  useEffect(() => {
    setPlaying(autoplay);
    setActiveShot('video');
  }, [game.id, autoplay]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let tick = activeShot === 'shot1' ? 140 : activeShot === 'shot2' ? 320 : activeShot === 'shot3' ? 540 : 0;

    const renderFrame = () => {
      const w = canvas.width;
      const h = canvas.height;
      const t = tick * 0.035;

      // Sky / backdrop gradient
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, game.coverSecondaryHex);
      bg.addColorStop(0.65, '#0b0d12');
      bg.addColorStop(1, '#060709');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      if (game.snapScene === 'platform') {
        // Parallax clouds & hills
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        for (let i = 0; i < 4; i++) {
          const cx = ((i * 150 - t * 24) % (w + 160) + (w + 160)) % (w + 160) - 80;
          ctx.fillRect(cx, 38 + (i % 2) * 26, 72, 14);
          ctx.fillRect(cx + 12, 28 + (i % 2) * 26, 46, 12);
        }
        // Distant mountains
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        for (let i = 0; i < 5; i++) {
          const mx = ((i * 120 - t * 32) % (w + 140) + (w + 140)) % (w + 140) - 70;
          ctx.beginPath();
          ctx.moveTo(mx, h - 54);
          ctx.lineTo(mx + 60, h - 135 - (i % 2) * 22);
          ctx.lineTo(mx + 120, h - 54);
          ctx.closePath();
          ctx.fill();
        }
        // Ground blocks
        ctx.fillStyle = game.accentHex;
        ctx.fillRect(0, h - 54, w, 6);
        ctx.fillStyle = '#1b1d24';
        ctx.fillRect(0, h - 48, w, 48);
        for (let x = 0; x < w + 32; x += 32) {
          const bx = x - ((t * 95) % 32);
          ctx.strokeStyle = 'rgba(255,255,255,0.09)';
          ctx.strokeRect(bx, h - 48, 32, 24);
        }
        // Floating coins
        for (let i = 0; i < 4; i++) {
          const cx = ((i * 130 + 180 - t * 95) % (w + 80) + (w + 80)) % (w + 80) - 40;
          const cy = h - 115 + Math.sin(t * 4 + i) * 7;
          ctx.fillStyle = '#f2c14e';
          ctx.fillRect(cx, cy, 10, 14);
          ctx.fillStyle = '#fff5cc';
          ctx.fillRect(cx + 3, cy + 3, 2, 8);
        }
        // Runner silhouette
        const jumpY = Math.max(0, Math.sin(t * 2.5) * 42);
        ctx.fillStyle = '#f4f6f8';
        ctx.fillRect(88, h - 86 - jumpY, 18, 24);
        ctx.fillStyle = game.accentHex;
        ctx.fillRect(86, h - 94 - jumpY, 22, 10);
      } else if (game.snapScene === 'racing') {
        const horizon = h * 0.44;
        // Horizon sun
        ctx.fillStyle = game.accentHex;
        ctx.beginPath();
        ctx.arc(w / 2, horizon, 38, Math.PI, 0);
        ctx.fill();
        // Ground
        ctx.fillStyle = '#14171e';
        ctx.fillRect(0, horizon, w, h - horizon);
        // Perspective road
        ctx.fillStyle = '#20242d';
        ctx.beginPath();
        ctx.moveTo(w / 2 - 22, horizon);
        ctx.lineTo(w / 2 + 22, horizon);
        ctx.lineTo(w - 28, h);
        ctx.lineTo(28, h);
        ctx.closePath();
        ctx.fill();
        // Center stripes
        ctx.fillStyle = game.accentHex;
        for (let i = 0; i < 9; i++) {
          const p = ((i / 9 + t * 0.48) % 1);
          const y1 = horizon + p * p * (h - horizon);
          const y2 = horizon + Math.min(1, (p + 0.06)) ** 2 * (h - horizon);
          const sw = 2 + p * 8;
          ctx.fillRect(w / 2 - sw / 2, y1, sw, Math.max(2, y2 - y1));
        }
        // Car sprite
        const steer = Math.sin(t * 1.4) * 32;
        ctx.fillStyle = '#f4f6f8';
        ctx.fillRect(w / 2 - 24 + steer, h - 58, 48, 22);
        ctx.fillStyle = game.accentHex;
        ctx.fillRect(w / 2 - 18 + steer, h - 68, 36, 12);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(w / 2 - 20 + steer, h - 46, 8, 5);
        ctx.fillRect(w / 2 + 12 + steer, h - 46, 8, 5);
      } else if (game.snapScene === 'fighting') {
        // Dojo floor & pillars
        ctx.fillStyle = '#1b1d26';
        ctx.fillRect(0, h - 58, w, 58);
        ctx.fillStyle = 'rgba(255,255,255,0.05)';
        for (let x = 40; x < w; x += 90) {
          ctx.fillRect(x, 42, 16, h - 100);
        }
        // Health bars
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(28, 20, 160, 12);
        ctx.fillRect(w - 188, 20, 160, 12);
        ctx.fillStyle = game.accentHex;
        ctx.fillRect(28, 20, 120 - Math.sin(t * 1.3) * 14, 12);
        ctx.fillRect(w - 148 + Math.cos(t * 1.1) * 12, 20, 120 - Math.cos(t * 1.1) * 12, 12);
        // Two fighters
        const p1x = w / 2 - 84 + Math.sin(t * 2.2) * 18;
        const p2x = w / 2 + 54 - Math.cos(t * 2.2) * 18;
        ctx.fillStyle = '#f4f6f8';
        ctx.fillRect(p1x, h - 122, 26, 64);
        ctx.fillStyle = game.accentHex;
        ctx.fillRect(p1x - 4, h - 134, 34, 14);
        ctx.fillStyle = '#a2adb9';
        ctx.fillRect(p2x, h - 122, 26, 64);
        ctx.fillStyle = '#cf4836';
        ctx.fillRect(p2x - 2, h - 134, 30, 14);
        // Impact flash
        if (Math.abs(Math.sin(t * 2.2)) > 0.92) {
          ctx.fillStyle = 'rgba(255,240,180,0.85)';
          ctx.beginPath();
          ctx.arc(w / 2, h - 98, 22, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (game.snapScene === 'shooter') {
        // Starfield
        for (let i = 0; i < 36; i++) {
          const sx = ((i * 73) % w);
          const sy = ((i * 41 + t * (40 + (i % 4) * 28)) % h);
          ctx.fillStyle = i % 3 === 0 ? game.accentHex : 'rgba(255,255,255,0.5)';
          ctx.fillRect(sx, sy, i % 5 === 0 ? 3 : 2, i % 5 === 0 ? 3 : 2);
        }
        // Enemies
        for (let i = 0; i < 5; i++) {
          const ex = 64 + i * 86 + Math.sin(t * 2 + i) * 16;
          const ey = 54 + (i % 2) * 28;
          ctx.fillStyle = game.accentHex;
          ctx.fillRect(ex - 14, ey, 28, 12);
          ctx.fillStyle = '#f4f6f8';
          ctx.fillRect(ex - 6, ey + 12, 12, 6);
        }
        // Ship & laser
        const shipX = w / 2 + Math.sin(t * 1.9) * 110;
        ctx.fillStyle = '#f4f6f8';
        ctx.beginPath();
        ctx.moveTo(shipX, h - 78);
        ctx.lineTo(shipX - 18, h - 42);
        ctx.lineTo(shipX + 18, h - 42);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = game.accentHex;
        const shotY = h - 84 - ((t * 220) % (h - 70));
        ctx.fillRect(shipX - 2, shotY, 4, 18);
      } else {
        // RPG / Adventure atmospheric scene
        // Moon
        ctx.fillStyle = 'rgba(244,246,248,0.86)';
        ctx.beginPath();
        ctx.arc(w - 92, 58, 28, 0, Math.PI * 2);
        ctx.fill();
        // Distant citadel towers
        ctx.fillStyle = '#141722';
        ctx.fillRect(58, h - 142, 42, 142);
        ctx.fillRect(100, h - 108, 60, 108);
        ctx.fillRect(180, h - 166, 56, 166);
        ctx.fillRect(236, h - 118, 70, 118);
        ctx.fillRect(324, h - 134, 48, 134);
        // Lit windows
        ctx.fillStyle = game.accentHex;
        for (let i = 0; i < 6; i++) {
          ctx.globalAlpha = 0.45 + 0.4 * Math.sin(t * 2 + i * 1.7);
          ctx.fillRect(72 + i * 48, h - 116 + (i % 3) * 20, 6, 10);
        }
        ctx.globalAlpha = 1;
        // Fireflies
        for (let i = 0; i < 12; i++) {
          const fx = (i * 42 + Math.sin(t + i) * 22) % w;
          const fy = h - 40 - ((i * 23 + t * 18) % 120);
          ctx.fillStyle = game.accentHex;
          ctx.fillRect(fx, fy, 3, 3);
        }
        // Subtle RPG dialogue box
        ctx.fillStyle = 'rgba(8, 10, 14, 0.8)';
        ctx.fillRect(28, h - 46, w - 56, 32);
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.strokeRect(28, h - 46, w - 56, 32);
        ctx.fillStyle = 'rgba(244,246,248,0.88)';
        ctx.font = '11px "JetBrains Mono", monospace';
        const snippet = game.title.toUpperCase().slice(0, 26);
        ctx.fillText(`► ${snippet} · ${game.year}`, 42, h - 26);
      }

      if (playing && activeShot === 'video') {
        tick += 1;
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    renderFrame();
    return () => cancelAnimationFrame(rafId);
  }, [game, activeShot, playing]);

  const handleScrape = () => {
    setScraping(true);
    window.setTimeout(() => {
      setScraping(false);
      onScrapeComplete(game.id);
    }, 680);
  };

  return (
    <div className="flex flex-col gap-4 h-full">
      {/* Main Video Snap / Screenshot Canvas */}
      <div className="relative rounded-xl overflow-hidden border border-[var(--border-subtle)] bg-black aspect-video shrink-0 group">
        <canvas
          ref={canvasRef}
          width={480}
          height={270}
          className="w-full h-full block object-cover"
        />
        {scanlines && <div className="crt-scanlines absolute inset-0 pointer-events-none" />}
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25 pointer-events-none" />

        {/* Stylized transparent game logo lockup */}
        <div className="absolute top-3 left-4 right-14 pointer-events-none">
          <div className="font-display font-bold text-lg md:text-xl tracking-wide text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] truncate">
            {game.title}
          </div>
          <div className="text-[11px] text-white/75 font-mono-tech">
            {activeShot === 'video' ? 'PRÉVIA EM VÍDEO · SNAP' : `CAPTURA DE TELA ${activeShot.slice(-1)}`}
          </div>
        </div>

        {/* Media Controls overlay */}
        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          {activeShot === 'video' && (
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              title={playing ? 'Pausar prévia' : 'Reproduzir prévia'}
              className="w-8 h-8 rounded-lg bg-black/60 hover:bg-black/85 border border-white/15 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
            </button>
          )}
        </div>

        {/* Scraping indicator overlay */}
        {scraping && (
          <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center gap-2 text-white">
            <RefreshCw className="w-6 h-6 animate-spin text-[var(--accent)]" />
            <span className="text-xs font-medium">Atualizando capa, logo e vídeo snap...</span>
          </div>
        )}
      </div>

      {/* Box Art + Screenshot Selector Row */}
      <div className="flex items-start gap-4">
        {/* 2D / 3D Box Art */}
        <div className="shrink-0">
          <div className={boxArtMode === '3d' ? 'box-3d-stage w-[96px] h-[132px]' : 'w-[96px] h-[132px]'}>
            <div
              className={`relative w-full h-full rounded-[4px] border border-white/20 shadow-lg overflow-hidden flex flex-col justify-between p-2.5 ${
                boxArtMode === '3d' ? 'box-3d-case' : ''
              }`}
              style={{
                background: `linear-gradient(155deg, ${game.accentHex}38 0%, ${game.coverSecondaryHex} 48%, #0c0e12 100%)`,
              }}
            >
              {boxArtMode === '3d' && (
                <div
                  className="box-3d-spine absolute top-0 left-0 bottom-0 w-[12px] bg-black/70 border-r border-white/15"
                  aria-hidden="true"
                />
              )}
              <div className="text-[9px] font-mono-tech text-white/75 tracking-wider uppercase truncate">
                {system.shortName}
              </div>
              <div className="font-display font-bold text-sm leading-tight text-white line-clamp-3">
                {game.title}
              </div>
              <div className="flex items-center justify-between text-[9px] font-mono-tech text-white/65 border-t border-white/15 pt-1">
                <span>{game.year}</span>
                <span>{game.players}</span>
              </div>
            </div>
          </div>

          <div className="mt-2 flex items-center gap-1 bg-[var(--bg-elevated)] p-0.5 rounded-md border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => onChangeBoxArtMode('2d')}
              className={`flex-1 flex items-center justify-center gap-1 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer ${
                boxArtMode === '2d'
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Square className="w-2.5 h-2.5" />
              2D
            </button>
            <button
              type="button"
              onClick={() => onChangeBoxArtMode('3d')}
              className={`flex-1 flex items-center justify-center gap-1 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer ${
                boxArtMode === '3d'
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Box className="w-2.5 h-2.5" />
              3D
            </button>
          </div>
        </div>

        {/* Shot Switcher + Refresh Scraping */}
        <div className="flex-1 min-w-0 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Mídia do Jogo</span>
            <button
              type="button"
              onClick={handleScrape}
              disabled={scraping}
              className="flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:underline cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <RefreshCw className={`w-3 h-3 ${scraping ? 'animate-spin' : ''}`} />
              Refazer Scraping
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                { id: 'video', label: 'Snap' },
                { id: 'shot1', label: 'Tela 1' },
                { id: 'shot2', label: 'Tela 2' },
                { id: 'shot3', label: 'Tela 3' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveShot(item.id);
                  if (item.id === 'video') setPlaying(true);
                }}
                className={`py-2 px-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  activeShot === item.id
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-3">
            {game.description}
          </div>
          <div className="font-mono-tech text-[11px] text-[var(--text-muted)] truncate">
            {game.romPath}
          </div>
        </div>
      </div>
    </div>
  );
}
