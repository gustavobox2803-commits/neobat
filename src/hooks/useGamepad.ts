import { useEffect, useRef, useState } from 'react';

export type PadAction =
  | 'UP'
  | 'DOWN'
  | 'LEFT'
  | 'RIGHT'
  | 'A'
  | 'B'
  | 'X'
  | 'Y'
  | 'L1'
  | 'R1'
  | 'SELECT'
  | 'START';

export interface ConnectedGamepadInfo {
  connected: boolean;
  id: string;
  brandLabel: string;
  index: number;
  buttonsPressed: number[];
}

function classifyGamepad(rawId: string): string {
  const lower = rawId.toLowerCase();
  if (lower.includes('xbox') || lower.includes('xinput') || lower.includes('045e')) {
    return 'Xbox (XInput Autoconfig)';
  }
  if (
    lower.includes('dualsense') ||
    lower.includes('dualshock') ||
    lower.includes('wireless controller') ||
    lower.includes('playstation') ||
    lower.includes('054c')
  ) {
    return 'PlayStation DualShock/DualSense';
  }
  if (lower.includes('8bitdo') || lower.includes('pro controller')) {
    return '8BitDo / Pro Controller';
  }
  if (lower.includes('arcade') || lower.includes('dragonrise') || lower.includes('sanwa')) {
    return 'Comando Arcade USB';
  }
  return 'Controle USB / Bluetooth Genérico';
}

export function useGamepad(
  onAction: (action: PadAction) => void,
  enabled = true
): ConnectedGamepadInfo {
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;

  const [padInfo, setPadInfo] = useState<ConnectedGamepadInfo>({
    connected: false,
    id: 'Nenhum controle físico detectado',
    brandLabel: 'Teclado ativo (espelho de controle)',
    index: -1,
    buttonsPressed: [],
  });

  const lastPressTimeRef = useRef<Record<string, number>>({});
  const prevButtonsRef = useRef<Record<number, boolean>>({});
  const prevAxisDirRef = useRef<string>('');

  useEffect(() => {
    const syncConnection = () => {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const active = Array.from(pads).find((p) => p && p.connected) ?? null;
      if (active) {
        setPadInfo({
          connected: true,
          id: active.id,
          brandLabel: classifyGamepad(active.id),
          index: active.index,
          buttonsPressed: [],
        });
      } else {
        setPadInfo({
          connected: false,
          id: 'Nenhum controle físico detectado',
          brandLabel: 'Teclado ativo (espelho de controle)',
          index: -1,
          buttonsPressed: [],
        });
      }
    };

    window.addEventListener('gamepadconnected', syncConnection);
    window.addEventListener('gamepaddisconnected', syncConnection);
    syncConnection();

    return () => {
      window.removeEventListener('gamepadconnected', syncConnection);
      window.removeEventListener('gamepaddisconnected', syncConnection);
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;

    let rafId = 0;

    const emitWithCooldown = (action: PadAction, cooldownMs = 175) => {
      const now = performance.now();
      const prev = lastPressTimeRef.current[action] ?? 0;
      if (now - prev >= cooldownMs) {
        lastPressTimeRef.current[action] = now;
        onActionRef.current(action);
      }
    };

    const poll = () => {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const active = Array.from(pads).find((p) => p && p.connected);

      if (active) {
        const pressedIndices: number[] = [];
        active.buttons.forEach((btn, idx) => {
          if (btn.pressed) pressedIndices.push(idx);
          const wasPressed = !!prevButtonsRef.current[idx];
          if (btn.pressed && !wasPressed) {
            switch (idx) {
              case 0:
                emitWithCooldown('A', 120);
                break;
              case 1:
                emitWithCooldown('B', 120);
                break;
              case 2:
                emitWithCooldown('X', 120);
                break;
              case 3:
                emitWithCooldown('Y', 120);
                break;
              case 4:
                emitWithCooldown('L1', 150);
                break;
              case 5:
                emitWithCooldown('R1', 150);
                break;
              case 8:
                emitWithCooldown('SELECT', 150);
                break;
              case 9:
                emitWithCooldown('START', 150);
                break;
              case 12:
                emitWithCooldown('UP', 165);
                break;
              case 13:
                emitWithCooldown('DOWN', 165);
                break;
              case 14:
                emitWithCooldown('LEFT', 165);
                break;
              case 15:
                emitWithCooldown('RIGHT', 165);
                break;
            }
          }
          prevButtonsRef.current[idx] = btn.pressed;
        });

        // Left analog stick navigation
        const lx = active.axes[0] ?? 0;
        const ly = active.axes[1] ?? 0;
        const dir =
          ly < -0.6 ? 'UP' : ly > 0.6 ? 'DOWN' : lx < -0.6 ? 'LEFT' : lx > 0.6 ? 'RIGHT' : '';
        if (dir && dir !== prevAxisDirRef.current) {
          emitWithCooldown(dir as PadAction, 175);
        }
        prevAxisDirRef.current = dir;

        setPadInfo((prev) => {
          const sameIds =
            prev.connected &&
            prev.index === active.index &&
            prev.buttonsPressed.length === pressedIndices.length &&
            prev.buttonsPressed.every((v, i) => v === pressedIndices[i]);
          if (sameIds) return prev;
          return {
            connected: true,
            id: active.id,
            brandLabel: classifyGamepad(active.id),
            index: active.index,
            buttonsPressed: pressedIndices,
          };
        });
      }

      rafId = requestAnimationFrame(poll);
    };

    rafId = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(rafId);
  }, [enabled]);

  return padInfo;
}
