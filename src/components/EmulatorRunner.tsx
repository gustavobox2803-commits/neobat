import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  FastForward,
  LogOut,
  Pause,
  Play,
  RotateCcw,
  Save,
  Upload,
} from 'lucide-react';
import { GameEntry, HotkeyMapping, SystemEntry } from '../types';
import { retroAudio } from '../services/audio';

interface EmulatorRunnerProps {
  game: GameEntry;
  system: SystemEntry;
  emulatorName: string;
  hotkeys: HotkeyMapping;
  scanlines: boolean;
  unlockedIds: string[];
  onUnlockAchievement: (achievementId: string, title: string, points: number) => void;
  onNotify: (title: string, subtitle?: string) => void;
  onExit: (sessionScore: number, elapsedMinutes: number) => void;
}

interface SnapshotData {
  score: number;
  px: number;
  py: number;
  obsX: number;
  enemyX: number;
  enemyY: number;
  ballX: number;
  ballY: number;
  ballVx: number;
  ballVy: number;
  savedAt: string;
}

export function EmulatorRunner({
  game,
  system,
  emulatorName,
  hotkeys,
  scanlines,
  unlockedIds,
  onUnlockAchievement,
  onNotify,
  onExit,
}: EmulatorRunnerProps) {
  const [phase, setPhase] = useState<'launching' | 'playing'>('launching');
  const [paused, setPaused] = useState(false);
  const [fastForward, setFastForward] = useState(false);
  const [score, setScore] = useState(0);
  const [hasSaveState, setHasSaveState] = useState(false);
  const [exitWarnCount, setExitWarnCount] = useState(0);
  const [flashMsg, setFlashMsg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const startedAtRef = useRef<number>(Date.now());
  const keysRef = useRef<Set<string>>(new Set());
  const snapshotRef = useRef<SnapshotData | null>(null);
  const stateRef = useRef({
    px: 260,
    py: 260,
    vy: 0,
    obsX: 520,
    enemyX: 160,
    enemyY: 42,
    enemyDir: 1,
    bulletY: -10,
    bulletX: 0,
    ballX: 280,
    ballY: 210,
    ballVx: 3.4,
    ballVy: -3.4,
    score: 0,
    frame: 0,
  });

  const unlockedSetRef = useRef<Set<string>>(new Set(unlockedIds));
  useEffect(() => {
    unlockedSetRef.current = new Set(unlockedIds);
  }, [unlockedIds]);

  const showFlash = useCallback((msg: string) => {
    setFlashMsg(msg);
    window.setTimeout(() => {
      setFlashMsg((prev) => (prev === msg ? null : prev));
    }, 1800);
  }, []);

  const triggerAchievements = useCallback(
    (type: 'launch' | 'score' | 'savestate' | 'screenshot', currentScore = 0) => {
      game.achievements.forEach((ach) => {
        if (unlockedSetRef.current.has(ach.id)) return;
        if (
          ach.triggerType === type &&
          (type !== 'score' || currentScore >= (ach.threshold ?? 20))
        ) {
          unlockedSetRef.current.add(ach.id);
          onUnlockAchievement(ach.id, ach.title, ach.points);
        }
      });
    },
    [game.achievements, onUnlockAchievement]
  );

  // Brief direct launch splash (no intermediate menus!)
  useEffect(() => {
    retroAudio.playSfx('launch');
    const timer = window.setTimeout(() => {
      setPhase('playing');
      triggerAchievements('launch');
    }, 950);
    return () => window.clearTimeout(timer);
  }, [triggerAchievements]);

  const handleSaveState = useCallback(() => {
    const s = stateRef.current;
    snapshotRef.current = {
      score: s.score,
      px: s.px,
      py: s.py,
      obsX: s.obsX,
      enemyX: s.enemyX,
      enemyY: s.enemyY,
      ballX: s.ballX,
      ballY: s.ballY,
      ballVx: s.ballVx,
      ballVy: s.ballVy,
      savedAt: new Date().toLocaleTimeString('pt-BR'),
    };
    setHasSaveState(true);
    retroAudio.playSfx('save');
    showFlash(`Save State salvo (${snapshotRef.current.savedAt})`);
    triggerAchievements('savestate');
  }, [showFlash, triggerAchievements]);

  const handleLoadState = useCallback(() => {
    const snap = snapshotRef.current;
    if (!snap) {
      retroAudio.playSfx('warn');
      showFlash('Nenhum Save State neste slot ainda');
      return;
    }
    stateRef.current.score = snap.score;
    stateRef.current.px = snap.px;
    stateRef.current.py = snap.py;
    stateRef.current.obsX = snap.obsX;
    stateRef.current.enemyX = snap.enemyX;
    stateRef.current.enemyY = snap.enemyY;
    stateRef.current.ballX = snap.ballX;
    stateRef.current.ballY = snap.ballY;
    stateRef.current.ballVx = snap.ballVx;
    stateRef.current.ballVy = snap.ballVy;
    setScore(snap.score);
    retroAudio.playSfx('load');
    showFlash(`Save State carregado (${snap.savedAt})`);
  }, [showFlash]);

  const handleScreenshot = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    retroAudio.playSfx('shutter');
    const dataUrl = canvas.toDataURL('image/png');
    const anchor = document.createElement('a');
    anchor.href = dataUrl;
    anchor.download = `${game.id}-screenshot.png`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    showFlash('Screenshot salva em ./screenshots/');
    triggerAchievements('screenshot');
  }, [game.id, showFlash, triggerAchievements]);

  const handleReset = useCallback(() => {
    stateRef.current = {
      px: 260,
      py: 260,
      vy: 0,
      obsX: 520,
      enemyX: 160,
      enemyY: 42,
      enemyDir: 1,
      bulletY: -10,
      bulletX: 0,
      ballX: 280,
      ballY: 210,
      ballVx: 3.4,
      ballVy: -3.4,
      score: 0,
      frame: 0,
    };
    setScore(0);
    setPaused(false);
    retroAudio.playSfx('confirm');
    showFlash('Jogo reiniciado');
  }, [showFlash]);

  const triggerExitTap = useCallback(() => {
    setExitWarnCount((count) => {
      if (count >= 1) {
        const mins = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 60000));
        onExit(stateRef.current.score, mins);
        return 0;
      }
      retroAudio.playSfx('warn');
      showFlash('Pressione Select + Start (ou Esc) novamente para sair');
      window.setTimeout(() => setExitWarnCount(0), 2600);
      return 1;
    });
  }, [onExit, showFlash]);

  // Keyboard bindings inside emulator
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      keysRef.current.add(e.key.toLowerCase());
      if (e.key === 'Escape') triggerExitTap();
      if (e.key.toLowerCase() === 'p') setPaused((p) => !p);
      if (e.key === 'F2') handleSaveState();
      if (e.key === 'F4') handleLoadState();
      if (e.key === 'F8') handleScreenshot();
      if (e.key.toLowerCase() === 'f') setFastForward((ff) => !ff);
    };
    const onUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [handleLoadState, handleSaveState, handleScreenshot, triggerExitTap]);

  // Gamepad exit hotkey (Select + Start x2) & action mapping inside emulator
  useEffect(() => {
    if (phase !== 'playing') return;
    let rafId = 0;
    let prevCombo = false;
    let prevSave = false;
    let prevLoad = false;

    const poll = () => {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const pad = Array.from(pads).find((p) => p && p.connected);
      if (pad) {
        const selectHeld = !!pad.buttons[8]?.pressed;
        const startHeld = !!pad.buttons[9]?.pressed;
        const r1Held = !!pad.buttons[5]?.pressed;
        const l1Held = !!pad.buttons[4]?.pressed;
        const comboExit = selectHeld && startHeld;
        const comboSave = selectHeld && r1Held;
        const comboLoad = selectHeld && l1Held;

        if (comboExit && !prevCombo) triggerExitTap();
        if (comboSave && !prevSave) handleSaveState();
        if (comboLoad && !prevLoad) handleLoadState();
        prevCombo = comboExit;
        prevSave = comboSave;
        prevLoad = comboLoad;

        const lx = pad.axes[0] ?? 0;
        const ly = pad.axes[1] ?? 0;
        if (pad.buttons[14]?.pressed || lx < -0.5) keysRef.current.add('padleft');
        else keysRef.current.delete('padleft');
        if (pad.buttons[15]?.pressed || lx > 0.5) keysRef.current.add('padright');
        else keysRef.current.delete('padright');
        if (pad.buttons[12]?.pressed || ly < -0.5) keysRef.current.add('padup');
        else keysRef.current.delete('padup');
        if (pad.buttons[13]?.pressed || ly > 0.5) keysRef.current.add('paddown');
        else keysRef.current.delete('paddown');
        if (pad.buttons[0]?.pressed) keysRef.current.add('padaction');
        else keysRef.current.delete('padaction');
      }
      rafId = requestAnimationFrame(poll);
    };
    rafId = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(rafId);
  }, [phase, handleLoadState, handleSaveState, triggerExitTap]);

  // Main playable canvas loop
  useEffect(() => {
    if (phase !== 'playing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const stepSimulation = () => {
      const s = stateRef.current;
      const k = keysRef.current;
      const left = k.has('arrowleft') || k.has('a') || k.has('padleft');
      const right = k.has('arrowright') || k.has('d') || k.has('padright');
      const up = k.has('arrowup') || k.has('w') || k.has('padup') || k.has(' ') || k.has('padaction');
      const down = k.has('arrowdown') || k.has('s') || k.has('paddown');
      const w = canvas.width;
      const h = canvas.height;
      s.frame += 1;

      if (game.miniEngine === 'shooter') {
        if (left) s.px = Math.max(24, s.px - 5.5);
        if (right) s.px = Math.min(w - 24, s.px + 5.5);
        if (up && s.bulletY < 0) {
          s.bulletY = h - 56;
          s.bulletX = s.px;
        }
        if (s.bulletY >= 0) {
          s.bulletY -= 9;
          if (Math.abs(s.bulletX - s.enemyX) < 28 && Math.abs(s.bulletY - s.enemyY) < 22) {
            s.score += 10;
            setScore(s.score);
            triggerAchievements('score', s.score);
            s.bulletY = -10;
            s.enemyX = 60 + Math.random() * (w - 120);
            s.enemyY = 38 + Math.random() * 54;
            retroAudio.playSfx('confirm');
          }
          if (s.bulletY < 0) s.bulletY = -10;
        }
        s.enemyX += s.enemyDir * 3.1;
        if (s.enemyX > w - 40 || s.enemyX < 40) s.enemyDir *= -1;
      } else if (game.miniEngine === 'runner') {
        if (up && s.py >= h - 80) {
          s.vy = -12.5;
          retroAudio.playSfx('move');
        }
        s.vy += 0.65;
        s.py = Math.min(h - 80, s.py + s.vy);
        s.obsX -= 5.2;
        if (s.obsX < -24) {
          s.obsX = w + 30;
          s.score += 10;
          setScore(s.score);
          triggerAchievements('score', s.score);
        }
        if (Math.abs(s.obsX - 110) < 20 && s.py > h - 108) {
          s.obsX = w + 60;
          retroAudio.playSfx('warn');
        }
      } else if (game.miniEngine === 'breaker') {
        if (left) s.px = Math.max(46, s.px - 6.5);
        if (right) s.px = Math.min(w - 46, s.px + 6.5);
        s.ballX += s.ballVx;
        s.ballY += s.ballVy;
        if (s.ballX < 10 || s.ballX > w - 10) s.ballVx *= -1;
        if (s.ballY < 10) s.ballVy *= -1;
        if (s.ballY > h - 46 && s.ballY < h - 30 && Math.abs(s.ballX - s.px) < 52) {
          s.ballVy = -Math.abs(s.ballVy);
          s.score += 10;
          setScore(s.score);
          triggerAchievements('score', s.score);
          retroAudio.playSfx('move');
        }
        if (s.ballY > h + 8) {
          s.ballX = w / 2;
          s.ballY = h / 2;
          s.ballVy = -3.4;
        }
      } else {
        if (left) s.px = Math.max(20, s.px - 4.4);
        if (right) s.px = Math.min(w - 20, s.px + 4.4);
        if (up) s.py = Math.max(20, s.py - 4.4);
        if (down) s.py = Math.min(h - 20, s.py + 4.4);
        if (Math.hypot(s.px - s.enemyX, s.py - (s.enemyY + 80)) < 26) {
          s.score += 10;
          setScore(s.score);
          triggerAchievements('score', s.score);
          s.enemyX = 60 + Math.random() * (w - 120);
          s.enemyY = 10 + Math.random() * (h - 140);
          retroAudio.playSfx('confirm');
        }
      }
    };

    const draw = () => {
      const s = stateRef.current;
      const w = canvas.width;
      const h = canvas.height;
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, game.coverSecondaryHex);
      bg.addColorStop(1, '#090b0f');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle retro grid
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      for (let x = 0; x < w; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      if (game.miniEngine === 'shooter') {
        ctx.fillStyle = game.accentHex;
        ctx.fillRect(s.enemyX - 20, s.enemyY - 12, 40, 20);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(s.enemyX - 8, s.enemyY + 8, 16, 6);
        if (s.bulletY >= 0) {
          ctx.fillStyle = '#f2c14e';
          ctx.fillRect(s.bulletX - 2, s.bulletY, 4, 16);
        }
        ctx.fillStyle = '#f4f6f8';
        ctx.beginPath();
        ctx.moveTo(s.px, h - 56);
        ctx.lineTo(s.px - 20, h - 22);
        ctx.lineTo(s.px + 20, h - 22);
        ctx.closePath();
        ctx.fill();
      } else if (game.miniEngine === 'runner') {
        ctx.fillStyle = game.accentHex;
        ctx.fillRect(0, h - 56, w, 4);
        ctx.fillStyle = '#1b1d24';
        ctx.fillRect(0, h - 52, w, 52);
        ctx.fillStyle = '#f4f6f8';
        ctx.fillRect(100, s.py, 22, 24);
        ctx.fillStyle = game.accentHex;
        ctx.fillRect(98, s.py - 8, 26, 9);
        ctx.fillStyle = '#d94a4a';
        ctx.fillRect(s.obsX, h - 84, 22, 28);
      } else if (game.miniEngine === 'breaker') {
        ctx.fillStyle = '#f4f6f8';
        ctx.fillRect(s.px - 44, h - 38, 88, 10);
        ctx.fillStyle = game.accentHex;
        ctx.beginPath();
        ctx.arc(s.ballX, s.ballY, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        for (let i = 0; i < 6; i++) {
          ctx.fillRect(42 + i * 86, 46, 70, 18);
        }
      } else {
        ctx.fillStyle = game.accentHex;
        ctx.beginPath();
        ctx.arc(s.enemyX, s.enemyY + 80, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f4f6f8';
        ctx.fillRect(s.px - 10, s.py - 10, 20, 20);
      }

      // HUD inside canvas so screenshots include score!
      ctx.fillStyle = 'rgba(244,246,248,0.9)';
      ctx.font = 'bold 13px "JetBrains Mono", monospace';
      ctx.fillText(`PONTOS: ${String(s.score).padStart(4, '0')}`, 18, 28);
      ctx.fillStyle = 'rgba(244,246,248,0.55)';
      ctx.fillText(system.shortName, w - 76, 28);
    };

    const loop = () => {
      if (!paused) {
        const steps = fastForward ? 2 : 1;
        for (let i = 0; i < steps; i++) stepSimulation();
      }
      draw();
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [phase, paused, fastForward, game, system.shortName, triggerAchievements]);

  return (
    <div className="fixed inset-0 z-50 bg-[#050608] text-white flex flex-col animate-fade-fast">
      {phase === 'launching' ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 px-6 text-center">
          <div className="text-xs font-mono-tech tracking-[0.2em] uppercase text-[var(--accent)]">
            Inicializando Núcleo
          </div>
          <h2 className="font-display font-bold text-4xl md:text-5xl tracking-wide text-white">
            {game.title}
          </h2>
          <p className="text-sm text-white/65 font-mono-tech">
            {emulatorName} · {game.romPath}
          </p>
          <div className="w-56 h-1 rounded-full bg-white/15 overflow-hidden mt-3">
            <div className="h-full bg-[var(--accent)] animate-pulse w-4/5 rounded-full" />
          </div>
        </div>
      ) : (
        <>
          {/* Compact Emulator Top Bar */}
          <div className="flex items-center justify-between gap-4 px-6 py-3 bg-[#0c0e13] border-b border-white/10">
            <div className="min-w-0">
              <div className="font-display font-bold text-lg leading-none truncate">
                {game.title}
              </div>
              <div className="text-[11px] font-mono-tech text-white/60 mt-1 truncate">
                {emulatorName} · {system.shortName} · Pontos: {score}
                {fastForward ? ' · Avanço 2x' : ''}
                {paused ? ' · Pausado' : ''}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-white/10 hover:bg-white/20 transition-colors cursor-pointer whitespace-nowrap"
              >
                {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                {paused ? 'Continuar' : 'Pausar'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setFastForward((f) => !f);
                  onNotify(fastForward ? 'Velocidade normal (1x)' : 'Avanço rápido (2x)');
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  fastForward ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'bg-white/10 hover:bg-white/20'
                }`}
              >
                <FastForward className="w-3.5 h-3.5" />
                2x
              </button>
              <button
                type="button"
                onClick={handleSaveState}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-white/10 hover:bg-white/20 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                Salvar Estado
              </button>
              <button
                type="button"
                onClick={handleLoadState}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  hasSaveState ? 'bg-white/15 hover:bg-white/25' : 'bg-white/5 text-white/50'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                Carregar
              </button>
              <button
                type="button"
                onClick={handleScreenshot}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-white/10 hover:bg-white/20 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5" />
                Print
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-white/10 hover:bg-white/20 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
              <button
                type="button"
                onClick={triggerExitTap}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  exitWarnCount > 0 ? 'bg-red-600 text-white' : 'bg-white/15 hover:bg-red-600/80'
                }`}
              >
                <LogOut className="w-3.5 h-3.5" />
                {exitWarnCount > 0 ? 'Confirmar Saída' : 'Sair'}
              </button>
            </div>
          </div>

          {/* Centered Game Screen */}
          <div className="flex-1 flex flex-col items-center justify-center p-4 md:p-6 relative min-h-0">
            <div className="relative w-full max-w-[840px] aspect-[16/10] rounded-xl overflow-hidden border border-white/15 shadow-2xl bg-black">
              <canvas
                ref={canvasRef}
                width={600}
                height={375}
                className="w-full h-full block"
              />
              {scanlines && <div className="crt-scanlines absolute inset-0 pointer-events-none" />}
              {paused && (
                <div className="absolute inset-0 bg-black/65 flex items-center justify-center">
                  <span className="font-display font-bold text-3xl tracking-widest uppercase text-white">
                    Pausado
                  </span>
                </div>
              )}
              {flashMsg && (
                <div className="absolute bottom-4 left-4 right-4 flex justify-center pointer-events-none">
                  <div className="px-4 py-2 rounded-lg bg-black/85 border border-white/20 text-xs font-medium text-white shadow-lg">
                    {flashMsg}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs text-white/60">
              <span>Mover: Setas / WASD / Analógico</span>
              <span>Ação: Espaço / Botão A</span>
              <span>Save State: {hotkeys.saveState} (F2)</span>
              <span>Load State: {hotkeys.loadState} (F4)</span>
              <span>Print: {hotkeys.screenshot} (F8)</span>
              <span>Sair: {hotkeys.exitGame} (Esc 2x)</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
