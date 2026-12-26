import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Maximize2,
  Minimize2,
  Play,
  Plus,
  Power,
  Search,
  Star,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ActiveTab,
  AppPersistedState,
  BiosEntry,
  BoxArtMode,
  GameEntry,
  HotkeyMapping,
  PowerState,
  RetroAchievementsProfile,
  SettingsSection,
  SystemEntry,
  ThemeSettings,
  ToastMessage,
} from './types';
import {
  DEFAULT_EMULATOR_ASSIGNMENTS,
  DEFAULT_HOTKEYS,
  DEFAULT_RA_PROFILE,
  DEFAULT_THEME,
  INITIAL_BIOS,
  INITIAL_GAMES,
  INITIAL_WIFI_NETWORKS,
  SYSTEMS_CATALOG,
} from './data/catalog';
import {
  exportPortableConfig,
  loadPersistedState,
  savePersistedState,
} from './services/storage';
import { retroAudio } from './services/audio';
import { PadAction, useGamepad } from './hooks/useGamepad';
import { ConsoleEmblem } from './components/ConsoleEmblems';
import { MediaPreview } from './components/MediaPreview';
import { EmulatorRunner } from './components/EmulatorRunner';
import { SettingsOverlay } from './components/SettingsOverlay';
import { AddPortModal } from './components/AddPortModal';
import { SearchOverlay } from './components/SearchOverlay';

function buildInitialState(): AppPersistedState {
  const saved = loadPersistedState();
  return {
    games: saved?.games && saved.games.length > 0 ? saved.games : INITIAL_GAMES,
    bios: saved?.bios && saved.bios.length > 0 ? saved.bios : INITIAL_BIOS,
    emulatorAssignments: {
      ...DEFAULT_EMULATOR_ASSIGNMENTS,
      ...(saved?.emulatorAssignments ?? {}),
    },
    theme: {
      ...DEFAULT_THEME,
      ...(saved?.theme ?? {}),
    },
    hotkeys: {
      ...DEFAULT_HOTKEYS,
      ...(saved?.hotkeys ?? {}),
    },
    raProfile: {
      ...DEFAULT_RA_PROFILE,
      ...(saved?.raProfile ?? {}),
    },
    wifiEnabled: saved?.wifiEnabled ?? true,
    wifiNetworks:
      saved?.wifiNetworks && saved.wifiNetworks.length > 0
        ? saved.wifiNetworks
        : INITIAL_WIFI_NETWORKS,
    activeProfileName: saved?.activeProfileName ?? 'Padrão',
  };
}

export default function App() {
  const [appState, setAppState] = useState<AppPersistedState>(buildInitialState);
  const [activeTab, setActiveTab] = useState<ActiveTab>('systems');
  const [systemIdx, setSystemIdx] = useState(0);
  const [insideSystemId, setInsideSystemId] = useState<string | null>(null);
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null);
  const [genreFilter, setGenreFilter] = useState<string>('Todos');
  const [runningGameId, setRunningGameId] = useState<string | null>(null);
  const [settingsSection, setSettingsSection] = useState<SettingsSection | null>(null);
  const [showAddPort, setShowAddPort] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [powerState, setPowerState] = useState<PowerState>('running');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({});
  const audioUnlockedRef = useRef(false);

  const selectedSystem: SystemEntry = SYSTEMS_CATALOG[systemIdx] ?? SYSTEMS_CATALOG[0];

  // Persist changes to localStorage
  useEffect(() => {
    savePersistedState(appState);
  }, [appState]);

  // Apply theme & font data attributes to <html>
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', appState.theme.themeId);
    document.documentElement.setAttribute('data-font', appState.theme.fontId);
    retroAudio.configure({
      masterVolume: appState.theme.masterVolume,
      musicVolume: appState.theme.musicVolume,
      sfxEnabled: appState.theme.sfxEnabled,
      musicTrack: appState.theme.musicTrack,
    });
  }, [appState.theme]);

  // Unlock Web Audio on first user interaction
  useEffect(() => {
    const unlock = () => {
      if (!audioUnlockedRef.current) {
        audioUnlockedRef.current = true;
        retroAudio.unlockAndStartMusic();
      }
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Track real fullscreen state
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const pushToast = useCallback(
    (
      kind: ToastMessage['kind'],
      title: string,
      subtitle?: string,
      points?: number
    ) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-2), { id, kind, title, subtitle, points }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, kind === 'achievement' ? 4200 : 2800);
    },
    []
  );

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        pushToast('info', 'Tela cheia ativada');
      } else {
        await document.exitFullscreen();
      }
    } catch {
      pushToast('warning', 'Tela cheia bloqueada pelo navegador', 'Use F11 para alternar.');
    }
  }, [pushToast]);

  const systemMap = useMemo(() => {
    const m: Record<string, SystemEntry> = {};
    SYSTEMS_CATALOG.forEach((s) => (m[s.id] = s));
    return m;
  }, []);

  const getMissingBiosForSystem = useCallback(
    (sysId: string): BiosEntry[] => {
      const sys = systemMap[sysId];
      if (!sys || sys.requiredBiosIds.length === 0) return [];
      return appState.bios.filter(
        (b) => sys.requiredBiosIds.includes(b.id) && b.required && !b.present
      );
    },
    [appState.bios, systemMap]
  );

  const isGameListView = activeTab !== 'systems' || insideSystemId !== null;

  const displayedGames = useMemo(() => {
    let base: GameEntry[] = [];
    if (activeTab === 'systems' && insideSystemId) {
      base = appState.games.filter((g) => g.systemId === insideSystemId);
    } else if (activeTab === 'favorites') {
      base = appState.games.filter((g) => g.favorite);
    } else if (activeTab === 'recent') {
      base = appState.games
        .filter((g) => (g.lastPlayedAt ?? 0) > 0 || (g.playCount ?? 0) > 0)
        .sort((a, b) => (b.lastPlayedAt ?? 0) - (a.lastPlayedAt ?? 0));
    } else {
      base = [...appState.games].sort((a, b) => a.title.localeCompare(b.title));
    }

    if (genreFilter !== 'Todos') {
      base = base.filter((g) => g.genre === genreFilter);
    }
    return base;
  }, [activeTab, insideSystemId, appState.games, genreFilter]);

  const availableGenres = useMemo(() => {
    const pool =
      activeTab === 'systems' && insideSystemId
        ? appState.games.filter((g) => g.systemId === insideSystemId)
        : appState.games;
    return ['Todos', ...Array.from(new Set(pool.map((g) => g.genre))).sort()];
  }, [activeTab, insideSystemId, appState.games]);

  const selectedGame = useMemo(() => {
    if (displayedGames.length === 0) return null;
    return displayedGames.find((g) => g.id === selectedGameId) ?? displayedGames[0];
  }, [displayedGames, selectedGameId]);

  useEffect(() => {
    setGenreFilter('Todos');
  }, [activeTab, insideSystemId]);

  const launchGame = useCallback(
    (game: GameEntry) => {
      const missing = getMissingBiosForSystem(game.systemId);
      if (missing.length > 0) {
        pushToast(
          'warning',
          `BIOS ausente: ${missing[0].filename}`,
          'Iniciando com emulação alternativa (HLE).'
        );
      }
      setAppState((prev) => ({
        ...prev,
        games: prev.games.map((g) =>
          g.id === game.id
            ? {
                ...g,
                playCount: (g.playCount ?? 0) + 1,
                lastPlayedAt: Date.now(),
              }
            : g
        ),
      }));
      setRunningGameId(game.id);
    },
    [getMissingBiosForSystem, pushToast]
  );

  const toggleFavorite = useCallback(
    (gameId: string) => {
      retroAudio.playSfx('confirm');
      setAppState((prev) => {
        const target = prev.games.find((g) => g.id === gameId);
        const nextFav = !target?.favorite;
        if (target) {
          pushToast(
            'info',
            nextFav ? 'Adicionado aos Favoritos' : 'Removido dos Favoritos',
            target.title
          );
        }
        return {
          ...prev,
          games: prev.games.map((g) => (g.id === gameId ? { ...g, favorite: nextFav } : g)),
        };
      });
    },
    [pushToast]
  );

  const handlePadAction = useCallback(
    (action: PadAction) => {
      if (powerState !== 'running' || runningGameId) return;

      if (action === 'SELECT' || action === 'START') {
        retroAudio.playSfx('confirm');
        setSettingsSection((prev) => (prev ? null : 'power'));
        return;
      }

      if (settingsSection || showAddPort || showSearch) {
        if (action === 'B') {
          retroAudio.playSfx('back');
          setSettingsSection(null);
          setShowAddPort(false);
          setShowSearch(false);
        }
        return;
      }

      if (action === 'Y') {
        retroAudio.playSfx('confirm');
        setShowSearch(true);
        return;
      }

      if (action === 'L1' || action === 'R1') {
        const tabs: ActiveTab[] = ['systems', 'all', 'favorites', 'recent'];
        const curr = tabs.indexOf(activeTab);
        const next =
          action === 'R1'
            ? tabs[(curr + 1) % tabs.length]
            : tabs[(curr - 1 + tabs.length) % tabs.length];
        retroAudio.playSfx('move');
        setActiveTab(next);
        setInsideSystemId(null);
        return;
      }

      if (!isGameListView) {
        // Console Carousel Navigation
        const isVert = appState.theme.carouselLayout === 'vertical';
        const prevKey = isVert ? 'UP' : 'LEFT';
        const nextKey = isVert ? 'DOWN' : 'RIGHT';
        if (action === prevKey) {
          retroAudio.playSfx('move');
          setSystemIdx((i) => (i - 1 + SYSTEMS_CATALOG.length) % SYSTEMS_CATALOG.length);
        } else if (action === nextKey) {
          retroAudio.playSfx('move');
          setSystemIdx((i) => (i + 1) % SYSTEMS_CATALOG.length);
        } else if (action === 'A') {
          retroAudio.playSfx('confirm');
          setInsideSystemId(SYSTEMS_CATALOG[systemIdx].id);
          setSelectedGameId(null);
        }
      } else {
        // Game List Navigation
        if (action === 'B') {
          retroAudio.playSfx('back');
          if (activeTab === 'systems') setInsideSystemId(null);
          else setActiveTab('systems');
        } else if (action === 'DOWN' && displayedGames.length > 0) {
          retroAudio.playSfx('move');
          const currIdx = selectedGame
            ? displayedGames.findIndex((g) => g.id === selectedGame.id)
            : 0;
          setSelectedGameId(displayedGames[(currIdx + 1) % displayedGames.length].id);
        } else if (action === 'UP' && displayedGames.length > 0) {
          retroAudio.playSfx('move');
          const currIdx = selectedGame
            ? displayedGames.findIndex((g) => g.id === selectedGame.id)
            : 0;
          setSelectedGameId(
            displayedGames[(currIdx - 1 + displayedGames.length) % displayedGames.length].id
          );
        } else if (action === 'A' && selectedGame) {
          launchGame(selectedGame);
        } else if (action === 'X' && selectedGame) {
          toggleFavorite(selectedGame.id);
        }
      }
    },
    [
      powerState,
      runningGameId,
      settingsSection,
      showAddPort,
      showSearch,
      activeTab,
      isGameListView,
      appState.theme.carouselLayout,
      systemIdx,
      displayedGames,
      selectedGame,
      launchGame,
      toggleFavorite,
    ]
  );

  const gamepad = useGamepad(handlePadAction, powerState === 'running' && !runningGameId);

  // Full Keyboard Mirroring for 100% Controller-Style UX
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');

      if (e.key === 'F11') {
        e.preventDefault();
        toggleFullscreen();
        return;
      }
      if (runningGameId || isTyping) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePadAction('LEFT');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handlePadAction('RIGHT');
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        handlePadAction('UP');
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        handlePadAction('DOWN');
      } else if (e.key === 'Enter') {
        if (!settingsSection && !showAddPort && !showSearch) {
          e.preventDefault();
          handlePadAction('A');
        }
      } else if (e.key === 'Escape' || e.key === 'Backspace') {
        if (settingsSection || showAddPort || showSearch || isGameListView) {
          e.preventDefault();
          handlePadAction('B');
        }
      } else if (e.key === '/') {
        e.preventDefault();
        handlePadAction('Y');
      } else if (e.key.toLowerCase() === 'q') {
        handlePadAction('L1');
      } else if (e.key.toLowerCase() === 'e') {
        handlePadAction('R1');
      } else if (e.key.toLowerCase() === 'f' && isGameListView && selectedGame) {
        toggleFavorite(selectedGame.id);
      } else if (e.key.toLowerCase() === 's' && !settingsSection) {
        setSettingsSection('themes');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    runningGameId,
    settingsSection,
    showAddPort,
    showSearch,
    isGameListView,
    selectedGame,
    handlePadAction,
    toggleFullscreen,
    toggleFavorite,
  ]);

  const handleUpdateTheme = (patch: Partial<ThemeSettings>) => {
    setAppState((prev) => ({
      ...prev,
      theme: { ...prev.theme, ...patch },
    }));
  };

  const handleUpdateEmulator = (systemId: string, emulator: string) => {
    setAppState((prev) => ({
      ...prev,
      emulatorAssignments: { ...prev.emulatorAssignments, [systemId]: emulator },
    }));
    pushToast('success', 'Emulador atualizado', `${systemMap[systemId]?.name} → ${emulator}`);
  };

  const handleToggleBiosPresent = (biosId: string, verifiedName?: string) => {
    setAppState((prev) => ({
      ...prev,
      bios: prev.bios.map((b) =>
        b.id === biosId ? { ...b, present: true } : b
      ),
    }));
    pushToast(
      'success',
      'BIOS verificada com sucesso',
      verifiedName ? `${verifiedName} validada via MD5.` : 'Arquivo salvo em ./bios/'
    );
  };

  const handleScanAllBios = () => {
    const missing = appState.bios.filter((b) => b.required && !b.present).length;
    if (missing > 0) {
      pushToast(
        'warning',
        `Varredura concluída: ${missing} BIOS ausentes`,
        'Selecione os arquivos na lista para validar.'
      );
    } else {
      pushToast('success', 'Todas as BIOS obrigatórias verificadas');
    }
  };

  const handleUpdateHotkey = (key: keyof HotkeyMapping, value: string) => {
    setAppState((prev) => ({
      ...prev,
      hotkeys: { ...prev.hotkeys, [key]: value },
    }));
  };

  const handleUpdateRaProfile = (patch: Partial<RetroAchievementsProfile>) => {
    setAppState((prev) => ({
      ...prev,
      raProfile: { ...prev.raProfile, ...patch },
    }));
  };

  const handleUnlockAchievement = useCallback(
    (achId: string, title: string, points: number) => {
      retroAudio.playSfx('trophy');
      setAppState((prev) => {
        if (prev.raProfile.unlockedIds.includes(achId)) return prev;
        return {
          ...prev,
          raProfile: {
            ...prev.raProfile,
            unlockedIds: [...prev.raProfile.unlockedIds, achId],
          },
        };
      });
      pushToast('achievement', title, 'Conquista desbloqueada', points);
    },
    [pushToast]
  );

  const handleAddPort = (game: GameEntry) => {
    setAppState((prev) => ({
      ...prev,
      games: [game, ...prev.games],
    }));
    setActiveTab('systems');
    setInsideSystemId('ports');
    setSelectedGameId(game.id);
    pushToast('success', 'Port adicionado ao carrossel', game.title);
  };

  const handleRemovePort = (game: GameEntry) => {
    setAppState((prev) => ({
      ...prev,
      games: prev.games.filter((g) => g.id !== game.id),
    }));
    setSelectedGameId(null);
    pushToast('info', 'Port removido da biblioteca', game.title);
  };

  const handleImportPortable = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (parsed?.state?.games && parsed?.state?.theme) {
          setAppState(parsed.state as AppPersistedState);
          pushToast('success', 'Backup portátil restaurado', file.name);
        } else {
          pushToast('warning', 'Arquivo JSON inválido');
        }
      } catch {
        pushToast('warning', 'Não foi possível ler o backup');
      }
    };
    reader.readAsText(file);
  };

  const handlePowerAction = (
    action: 'restarting-frontend' | 'restarting-pc' | 'powered-off'
  ) => {
    setSettingsSection(null);
    setPowerState(action);
    if (action === 'restarting-frontend') {
      retroAudio.playSfx('launch');
      window.setTimeout(() => {
        setInsideSystemId(null);
        setActiveTab('systems');
        setPowerState('running');
        pushToast('info', 'NeoBat reiniciado com sucesso');
      }, 1500);
    } else if (action === 'restarting-pc') {
      retroAudio.playSfx('back');
      window.setTimeout(() => {
        setInsideSystemId(null);
        setActiveTab('systems');
        setPowerState('running');
        pushToast('info', 'Sistema reiniciado');
      }, 2400);
    } else {
      retroAudio.stopMusic();
      retroAudio.playSfx('back');
    }
  };

  const runningGame = runningGameId
    ? appState.games.find((g) => g.id === runningGameId) ?? null
    : null;
  const runningSystem = runningGame ? systemMap[runningGame.systemId] : null;
  const activeSystemObj = insideSystemId ? systemMap[insideSystemId] : selectedSystem;
  const selectedSysMissingBios = getMissingBiosForSystem(activeSystemObj.id);
  const selectedSysGameCount = appState.games.filter((g) => g.systemId === selectedSystem.id).length;

  const isLightTheme = appState.theme.themeId === 'light-museum';
  const totalUnlockedPoints = appState.games.reduce(
    (sum, g) =>
      sum +
      g.achievements
        .filter((a) => appState.raProfile.unlockedIds.includes(a.id))
        .reduce((p, a) => p + a.points, 0),
    0
  );

  // Power / Reboot Overlay Screen
  if (powerState !== 'running') {
    return (
      <div className="fixed inset-0 bg-[#050608] text-white flex flex-col items-center justify-center gap-5 p-6 text-center">
        <Power className="w-10 h-10 text-[var(--accent)]" />
        <h1 className="font-display font-bold text-3xl tracking-wide">
          {powerState === 'restarting-frontend'
            ? 'Reiniciando NeoBat...'
            : powerState === 'restarting-pc'
              ? 'Reiniciando o computador...'
              : 'Sistema desligado com segurança'}
        </h1>
        {powerState === 'powered-off' ? (
          <button
            type="button"
            onClick={() => {
              setPowerState('running');
              retroAudio.playSfx('launch');
            }}
            className="mt-2 px-6 py-2.5 text-sm font-semibold rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] cursor-pointer"
          >
            Ligar Novamente
          </button>
        ) : (
          <div className="w-48 h-1 rounded-full bg-white/15 overflow-hidden">
            <div className="h-full bg-[var(--accent)] animate-pulse w-3/4 rounded-full" />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="relative h-screen w-screen overflow-hidden flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] select-none">
      {/* Atmospheric Backdrop Image / Gradient (Zero broken images fallback!) */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {activeSystemObj.backdropImage && !imgFailed[activeSystemObj.id] ? (
          <img
            key={activeSystemObj.id}
            src={activeSystemObj.backdropImage}
            alt={activeSystemObj.name}
            referrerPolicy="no-referrer"
            onError={() =>
              setImgFailed((prev) => ({ ...prev, [activeSystemObj.id]: true }))
            }
            className="w-full h-full object-cover object-center transition-opacity duration-500"
            style={{ opacity: isLightTheme ? 0.14 : isGameListView ? 0.2 : 0.72 }}
          />
        ) : (
          <div
            className="w-full h-full transition-colors duration-500"
            style={{
              background: isLightTheme
                ? `radial-gradient(circle at 75% 35%, ${activeSystemObj.accentHex}28, var(--bg-canvas) 65%)`
                : `radial-gradient(circle at 75% 35%, ${activeSystemObj.accentHex}30, ${activeSystemObj.gradientFrom} 42%, var(--bg-canvas) 82%)`,
            }}
          />
        )}
        <div
          className="absolute inset-0"
          style={{
            background: isLightTheme
              ? 'linear-gradient(90deg, var(--bg-canvas) 22%, rgba(242,241,237,0.78) 65%, rgba(242,241,237,0.68) 100%)'
              : 'linear-gradient(90deg, rgba(8,10,13,0.94) 0%, rgba(8,10,13,0.72) 48%, rgba(8,10,13,0.42) 100%), linear-gradient(0deg, rgba(8,10,13,0.96) 0%, rgba(8,10,13,0.18) 38%, rgba(8,10,13,0.72) 100%)',
          }}
        />
      </div>

      {/* STRICT 3-ZONE TOP BAR CONTRACT */}
      <header className="relative z-20 flex items-center justify-between gap-8 px-6 lg:px-10 h-16 shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 backdrop-blur-md">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={() => {
            setActiveTab('systems');
            setInsideSystemId(null);
          }}
          className="font-display font-bold text-2xl tracking-wider text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer"
        >
          NeoBat
        </button>

        {/* Zone 2: 5 clean single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
          {(
            [
              { id: 'systems', label: 'Consoles' },
              { id: 'all', label: 'Todos os Jogos' },
              { id: 'favorites', label: 'Favoritos' },
              { id: 'recent', label: 'Últimos Jogados' },
            ] as { id: ActiveTab; label: string }[]
          ).map((nav) => {
            const active = activeTab === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => {
                  retroAudio.playSfx('move');
                  setActiveTab(nav.id);
                  setInsideSystemId(null);
                }}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                  active
                    ? 'border-[var(--accent)] text-[var(--text-primary)]'
                    : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {nav.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              retroAudio.playSfx('confirm');
              setSettingsSection('themes');
            }}
            className="py-1 whitespace-nowrap shrink-0 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer border-b-2 border-transparent"
          >
            Configurações
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <button
          type="button"
          onClick={toggleFullscreen}
          className="flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] hover:brightness-110 transition-all whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isFullscreen ? (
            <>
              <Minimize2 className="w-3.5 h-3.5" />
              Sair Tela Cheia
            </>
          ) : (
            <>
              <Maximize2 className="w-3.5 h-3.5" />
              Tela Cheia
            </>
          )}
        </button>
      </header>

      {/* MAIN CONTENT VIEWPORT */}
      <main className="relative z-10 flex-1 min-h-0 flex flex-col overflow-hidden">
        {!isGameListView ? (
          /* ================= CONSOLE CAROUSEL VIEW ================= */
          <div
            className={`flex-1 min-h-0 flex ${
              appState.theme.carouselLayout === 'vertical'
                ? 'flex-col md:flex-row'
                : 'flex-col justify-between'
            } px-6 lg:px-12 py-6 lg:py-8 gap-6`}
          >
            {/* Vertical Left Selector Rail */}
            {appState.theme.carouselLayout === 'vertical' && (
              <div className="md:w-72 shrink-0 flex md:flex-col gap-2 overflow-x-auto md:overflow-y-auto retro-scroll pr-2">
                {SYSTEMS_CATALOG.map((sys, idx) => {
                  const active = idx === systemIdx;
                  return (
                    <button
                      key={sys.id}
                      type="button"
                      onClick={() => {
                        retroAudio.playSfx('move');
                        setSystemIdx(idx);
                      }}
                      onDoubleClick={() => {
                        retroAudio.playSfx('confirm');
                        setInsideSystemId(sys.id);
                      }}
                      className={`px-4 py-3 rounded-lg text-left transition-all cursor-pointer shrink-0 border ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                          : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]/70 hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <div className="font-display font-bold text-lg leading-tight whitespace-nowrap">
                        {sys.name}
                      </div>
                      <div className="text-[11px] font-mono-tech opacity-70 mt-0.5 whitespace-nowrap">
                        {sys.releaseYear} ·{' '}
                        {appState.games.filter((g) => g.systemId === sys.id).length} jogos
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Focal Hero Showcase for Selected Console */}
            <div className="flex-1 flex flex-col justify-center max-w-2xl animate-fade-fast" key={selectedSystem.id}>
              <div className="w-60 h-20 -ml-3 text-[var(--text-primary)]">
                <ConsoleEmblem
                  systemId={selectedSystem.id}
                  accentHex={selectedSystem.accentHex}
                />
              </div>

              <h1 className="font-display font-bold text-4xl sm:text-5xl lg:text-6xl leading-[1.02] tracking-tight text-[var(--text-primary)] mt-1 text-balance">
                {selectedSystem.name}
              </h1>

              {/* Clean unboxed metadata separated by · */}
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[var(--text-secondary)] mt-3 tabular-nums">
                <span>{selectedSystem.manufacturer}</span>
                <span aria-hidden="true">·</span>
                <span>{selectedSystem.releaseYear}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {selectedSysGameCount} {selectedSysGameCount === 1 ? 'jogo' : 'jogos'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tech text-xs">
                  {appState.emulatorAssignments[selectedSystem.id] || selectedSystem.defaultEmulator}
                </span>
              </div>

              <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed mt-4 max-w-xl">
                {selectedSystem.description}
              </p>

              {/* Automatic Missing BIOS Warning */}
              {selectedSysMissingBios.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSettingsSection('bios')}
                  className="mt-4 inline-flex items-center gap-2 text-xs font-medium text-[var(--status-warn)] hover:underline cursor-pointer w-fit"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    BIOS obrigatória ausente ({selectedSysMissingBios.map((b) => b.filename).join(', ')}) — Clique para gerenciar
                  </span>
                </button>
              )}

              {/* Primary CTA & Utility Actions */}
              <div className="flex flex-wrap items-center gap-3 mt-7">
                <button
                  type="button"
                  onClick={() => {
                    retroAudio.playSfx('confirm');
                    setInsideSystemId(selectedSystem.id);
                    setSelectedGameId(null);
                  }}
                  className="flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] hover:brightness-110 transition-all cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Abrir Biblioteca
                </button>

                {selectedSystem.id === 'ports' && (
                  <button
                    type="button"
                    onClick={() => setShowAddPort(true)}
                    className="flex items-center gap-2 px-4 py-3 text-sm font-medium rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)]/75 hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    Adicionar Port / PC
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShowSearch(true)}
                  className="flex items-center gap-2 px-4 py-3 text-sm font-medium rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/55 hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
                >
                  <Search className="w-4 h-4" />
                  Buscar Jogo
                </button>
              </div>
            </div>

            {/* Horizontal System Carousel Dock */}
            {appState.theme.carouselLayout === 'horizontal' && (
              <div className="shrink-0 flex items-center gap-3 pt-4 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => handlePadAction('LEFT')}
                  className="w-10 h-10 shrink-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 hover:bg-[var(--bg-elevated)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
                  aria-label="Console anterior"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>

                <div className="flex-1 overflow-x-auto retro-scroll flex items-center gap-3 py-1">
                  {SYSTEMS_CATALOG.map((sys, idx) => {
                    const active = idx === systemIdx;
                    const missing = getMissingBiosForSystem(sys.id).length > 0;
                    const count = appState.games.filter((g) => g.systemId === sys.id).length;
                    return (
                      <button
                        key={sys.id}
                        type="button"
                        onClick={() => {
                          if (active) {
                            retroAudio.playSfx('confirm');
                            setInsideSystemId(sys.id);
                            setSelectedGameId(null);
                          } else {
                            retroAudio.playSfx('move');
                            setSystemIdx(idx);
                          }
                        }}
                        className={`relative shrink-0 w-44 px-4 py-3.5 rounded-xl border text-left transition-all duration-200 cursor-pointer ${
                          active
                            ? 'border-[var(--accent)] bg-[var(--bg-surface)]/95 scale-[1.03] shadow-lg'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]/55 hover:bg-[var(--bg-surface)]/85 opacity-80 hover:opacity-100'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display font-bold text-lg tracking-wide text-[var(--text-primary)] truncate">
                            {sys.shortName}
                          </span>
                          {missing && (
                            <AlertTriangle
                              className="w-3.5 h-3.5 text-[var(--status-warn)] shrink-0"
                              aria-label="BIOS ausente"
                            />
                          )}
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)] mt-0.5 tabular-nums truncate">
                          {count} {count === 1 ? 'jogo' : 'jogos'} · {sys.releaseYear}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => handlePadAction('RIGHT')}
                  className="w-10 h-10 shrink-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 hover:bg-[var(--bg-elevated)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
                  aria-label="Próximo console"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            )}

            {/* Vertical Carousel Up/Down helpers on right edge */}
            {appState.theme.carouselLayout === 'vertical' && (
              <div className="hidden md:flex flex-col justify-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handlePadAction('UP')}
                  className="w-10 h-10 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/75 hover:bg-[var(--bg-elevated)] flex items-center justify-center cursor-pointer"
                  aria-label="Console acima"
                >
                  <ChevronUp className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => handlePadAction('DOWN')}
                  className="w-10 h-10 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/75 hover:bg-[var(--bg-elevated)] flex items-center justify-center cursor-pointer"
                  aria-label="Console abaixo"
                >
                  <ChevronDown className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>
        ) : (
          /* ================= GAME LIST + SCRAPING MEDIA SPLIT VIEW ================= */
          <div className="flex-1 min-h-0 flex flex-col px-6 lg:px-10 py-5 gap-4 animate-fade-fast">
            {/* Toolbar Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 shrink-0 pb-3 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-3 min-w-0">
                {activeTab === 'systems' && (
                  <button
                    type="button"
                    onClick={() => {
                      retroAudio.playSfx('back');
                      setInsideSystemId(null);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 hover:bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Consoles
                  </button>
                )}
                <div className="min-w-0">
                  <h1 className="font-display font-bold text-2xl sm:text-3xl leading-none text-[var(--text-primary)] truncate">
                    {activeTab === 'systems' && insideSystemId
                      ? systemMap[insideSystemId]?.name
                      : activeTab === 'favorites'
                        ? 'Favoritos'
                        : activeTab === 'recent'
                          ? 'Últimos Jogados'
                          : 'Todos os Jogos'}
                  </h1>
                  <div className="text-xs text-[var(--text-secondary)] mt-1 tabular-nums truncate">
                    {displayedGames.length} {displayedGames.length === 1 ? 'título' : 'títulos'}
                    {activeTab === 'systems' && insideSystemId && (
                      <>
                        {' · '}
                        {appState.emulatorAssignments[insideSystemId] ||
                          systemMap[insideSystemId]?.defaultEmulator}
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <select
                  aria-label="Filtrar por gênero"
                  value={genreFilter}
                  onChange={(e) => setGenreFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                >
                  {availableGenres.map((g) => (
                    <option key={g} value={g}>
                      {g === 'Todos' ? 'Todos os gêneros' : g}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => setShowSearch(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 hover:bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
                >
                  <Search className="w-3.5 h-3.5" />
                  Busca Rápida
                </button>

                {(insideSystemId === 'ports' || activeTab === 'all') && (
                  <button
                    type="button"
                    onClick={() => setShowAddPort(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent)]/40 text-xs font-semibold text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-fg)] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Adicionar Port
                  </button>
                )}
              </div>
            </div>

            {/* Two-Column Balanced Workspace */}
            {displayedGames.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 p-6">
                <p className="text-base text-[var(--text-secondary)]">
                  {activeTab === 'favorites'
                    ? 'Você ainda não marcou nenhum jogo como favorito.'
                    : 'Nenhum jogo corresponde ao filtro atual.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('all');
                    setGenreFilter('Todos');
                  }}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] cursor-pointer"
                >
                  Explorar Todos os Jogos
                </button>
              </div>
            ) : (
              <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-6 overflow-hidden">
                {/* Left Column: Clean Game List */}
                <div className="lg:col-span-5 xl:col-span-5 flex flex-col min-h-0 border border-[var(--border-subtle)] rounded-xl bg-[var(--bg-surface)]/80 overflow-hidden">
                  <div className="flex-1 overflow-y-auto retro-scroll divide-y divide-[var(--border-subtle)]">
                    {displayedGames.map((game) => {
                      const active = selectedGame?.id === game.id;
                      const sys = systemMap[game.systemId];
                      return (
                        <button
                          key={game.id}
                          type="button"
                          onClick={() => {
                            if (active) {
                              launchGame(game);
                            } else {
                              retroAudio.playSfx('move');
                              setSelectedGameId(game.id);
                            }
                          }}
                          className={`w-full flex items-center justify-between gap-3 px-4 py-3 text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[var(--accent-soft)] text-[var(--text-primary)]'
                              : 'hover:bg-[var(--bg-elevated)]/70 text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span
                                className={`font-medium text-sm truncate ${
                                  active ? 'text-[var(--accent)] font-semibold' : ''
                                }`}
                              >
                                {game.title}
                              </span>
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums truncate">
                              {activeTab !== 'systems' ? `${sys?.shortName} · ` : ''}
                              {game.genre} · {game.year} · {game.players}
                              {game.executableType && game.executableType !== 'ROM'
                                ? ` · ${game.executableType}`
                                : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {game.favorite && (
                              <Star className="w-3.5 h-3.5 fill-[var(--accent)] text-[var(--accent)]" />
                            )}
                            <span className="font-mono-tech text-xs text-[var(--text-muted)]">
                              {game.rating.toFixed(1)}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Right Column: Scraping Media + Launch Details */}
                {selectedGame && (
                  <div className="lg:col-span-7 xl:col-span-7 flex flex-col min-h-0 overflow-y-auto retro-scroll pr-1 gap-4">
                    <div className="p-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/85 flex flex-col gap-5">
                      <MediaPreview
                        game={selectedGame}
                        system={systemMap[selectedGame.systemId]}
                        boxArtMode={appState.theme.boxArtMode}
                        onChangeBoxArtMode={(mode: BoxArtMode) =>
                          handleUpdateTheme({ boxArtMode: mode })
                        }
                        scanlines={appState.theme.scanlines}
                        autoplay={appState.theme.videoSnapAutoplay}
                        onScrapeComplete={() =>
                          pushToast(
                            'success',
                            'Scraping concluído',
                            `Mídias atualizadas para ${selectedGame.title}`
                          )
                        }
                      />

                      {/* Clean unboxed game metadata + RA progress */}
                      <div className="pt-4 border-t border-[var(--border-subtle)] grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                        <div>
                          <div className="text-[var(--text-muted)]">Desenvolvedora</div>
                          <div className="font-medium text-[var(--text-primary)] mt-0.5 truncate">
                            {selectedGame.developer}
                          </div>
                        </div>
                        <div>
                          <div className="text-[var(--text-muted)]">Ano / Gênero</div>
                          <div className="font-medium text-[var(--text-primary)] mt-0.5 tabular-nums truncate">
                            {selectedGame.year} · {selectedGame.genre}
                          </div>
                        </div>
                        <div>
                          <div className="text-[var(--text-muted)]">Jogadores</div>
                          <div className="font-medium text-[var(--text-primary)] mt-0.5">
                            {selectedGame.players}
                          </div>
                        </div>
                        <div>
                          <div className="text-[var(--text-muted)]">Conquistas</div>
                          <div className="font-medium text-[var(--text-primary)] mt-0.5 tabular-nums flex items-center gap-1">
                            <Trophy className="w-3.5 h-3.5 text-[var(--accent)]" />
                            {
                              selectedGame.achievements.filter((a) =>
                                appState.raProfile.unlockedIds.includes(a.id)
                              ).length
                            }{' '}
                            / {selectedGame.achievements.length}
                          </div>
                        </div>
                      </div>

                      {/* Primary Action Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => launchGame(selectedGame)}
                            className="flex items-center gap-2 px-6 py-2.5 text-sm font-semibold rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] hover:brightness-110 transition-all cursor-pointer whitespace-nowrap"
                          >
                            <Play className="w-4 h-4 fill-current" />
                            Jogar Agora
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleFavorite(selectedGame.id)}
                            className="flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
                          >
                            <Star
                              className={`w-4 h-4 ${
                                selectedGame.favorite
                                  ? 'fill-[var(--accent)] text-[var(--accent)]'
                                  : ''
                              }`}
                            />
                            {selectedGame.favorite ? 'Favorito' : 'Favoritar'}
                          </button>
                        </div>

                        {selectedGame.isPort && (
                          <button
                            type="button"
                            onClick={() => handleRemovePort(selectedGame)}
                            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg text-[var(--status-err)] hover:bg-[var(--status-err)]/10 cursor-pointer whitespace-nowrap"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Remover Port
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* QUIET BOTTOM CONTROLLER & SYSTEM BAR */}
      <footer className="relative z-20 shrink-0 h-11 px-6 lg:px-10 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/85 backdrop-blur-md flex items-center justify-between gap-4 text-xs text-[var(--text-secondary)]">
        <div className="flex items-center gap-4 overflow-x-auto no-scrollbar whitespace-nowrap">
          <span>
            <strong className="text-[var(--text-primary)] font-mono-tech">A / Enter</strong>{' '}
            {isGameListView ? 'Jogar' : 'Abrir'}
          </span>
          {isGameListView && (
            <span>
              <strong className="text-[var(--text-primary)] font-mono-tech">B / Esc</strong> Voltar
            </span>
          )}
          <span>
            <strong className="text-[var(--text-primary)] font-mono-tech">Y / /</strong> Buscar
          </span>
          <span>
            <strong className="text-[var(--text-primary)] font-mono-tech">L1·R1 / Q·E</strong> Abas
          </span>
          <span className="hidden sm:inline">
            <strong className="text-[var(--text-primary)] font-mono-tech">Start / S</strong> Menu
          </span>
        </div>

        <div className="flex items-center gap-4 shrink-0 whitespace-nowrap">
          <button
            type="button"
            onClick={() => setSettingsSection('achievements')}
            className="hidden sm:flex items-center gap-1.5 hover:text-[var(--text-primary)] transition-colors cursor-pointer tabular-nums"
          >
            <Trophy className="w-3.5 h-3.5 text-[var(--accent)]" />
            {totalUnlockedPoints} pts
          </button>
          <button
            type="button"
            onClick={() => setSettingsSection('controls')}
            className="hidden md:flex items-center gap-1.5 hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <span>{gamepad.connected ? gamepad.brandLabel : 'Controle / Teclado'}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              handleUpdateTheme({
                sfxEnabled: !appState.theme.sfxEnabled,
                musicTrack: appState.theme.sfxEnabled ? 'off' : appState.theme.musicTrack,
              })
            }
            aria-label="Alternar áudio"
            className="hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            {appState.theme.sfxEnabled ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4 text-[var(--text-muted)]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setSettingsSection('power')}
            aria-label="Opções de Energia e Sistema"
            className="hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <Power className="w-4 h-4" />
          </button>
        </div>
      </footer>

      {/* PLAYABLE EMULATOR RUNNER */}
      {runningGame && runningSystem && (
        <EmulatorRunner
          game={runningGame}
          system={runningSystem}
          emulatorName={
            appState.emulatorAssignments[runningSystem.id] || runningSystem.defaultEmulator
          }
          hotkeys={appState.hotkeys}
          scanlines={appState.theme.scanlines}
          unlockedIds={appState.raProfile.unlockedIds}
          onUnlockAchievement={handleUnlockAchievement}
          onNotify={(title, subtitle) => pushToast('info', title, subtitle)}
          onExit={(_score, mins) => {
            setAppState((prev) => ({
              ...prev,
              games: prev.games.map((g) =>
                g.id === runningGame.id
                  ? { ...g, totalMinutes: (g.totalMinutes ?? 0) + mins }
                  : g
              ),
            }));
            setRunningGameId(null);
            retroAudio.playSfx('back');
          }}
        />
      )}

      {/* SETTINGS / BIOS / CONTROLS / ACHIEVEMENTS / PORTABILITY / POWER */}
      {settingsSection && (
        <SettingsOverlay
          initialSection={settingsSection}
          onClose={() => setSettingsSection(null)}
          systems={SYSTEMS_CATALOG}
          games={appState.games}
          bios={appState.bios}
          emulatorAssignments={appState.emulatorAssignments}
          theme={appState.theme}
          hotkeys={appState.hotkeys}
          raProfile={appState.raProfile}
          gamepad={gamepad}
          wifiEnabled={appState.wifiEnabled}
          wifiNetworks={appState.wifiNetworks}
          isFullscreen={isFullscreen}
          onUpdateTheme={handleUpdateTheme}
          onUpdateEmulator={handleUpdateEmulator}
          onToggleBiosPresent={handleToggleBiosPresent}
          onScanAllBios={handleScanAllBios}
          onUpdateHotkey={handleUpdateHotkey}
          onUpdateRaProfile={handleUpdateRaProfile}
          onToggleWifi={() =>
            setAppState((prev) => ({ ...prev, wifiEnabled: !prev.wifiEnabled }))
          }
          onConnectWifi={(ssid) => {
            setAppState((prev) => ({
              ...prev,
              wifiNetworks: prev.wifiNetworks.map((n) => ({
                ...n,
                connected: n.ssid === ssid,
              })),
            }));
            pushToast('success', 'Rede Wi-Fi conectada', ssid);
          }}
          onToggleFullscreen={toggleFullscreen}
          onExportPortable={() => {
            exportPortableConfig(appState);
            pushToast('success', 'Backup portátil exportado', 'neobat-config.json');
          }}
          onImportPortable={handleImportPortable}
          onPowerAction={handlePowerAction}
          onNotify={(title, subtitle) => pushToast('success', title, subtitle)}
        />
      )}

      {/* ADD PC PORT MODAL */}
      {showAddPort && (
        <AddPortModal onClose={() => setShowAddPort(false)} onAdd={handleAddPort} />
      )}

      {/* QUICK SEARCH OVERLAY */}
      {showSearch && (
        <SearchOverlay
          games={appState.games}
          systems={SYSTEMS_CATALOG}
          onClose={() => setShowSearch(false)}
          onSelectGame={(game) => {
            setActiveTab('systems');
            setInsideSystemId(game.systemId);
            setSelectedGameId(game.id);
          }}
          onLaunchGame={launchGame}
        />
      )}

      {/* LIVE TOASTS (RetroAchievements Trophies & System Alerts) */}
      <div className="fixed top-20 right-5 z-[60] flex flex-col gap-2.5 pointer-events-none max-w-sm">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="animate-toast pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)]/95 shadow-2xl backdrop-blur-md"
          >
            {toast.kind === 'achievement' ? (
              <Trophy className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" />
            ) : toast.kind === 'warning' ? (
              <AlertTriangle className="w-4 h-4 text-[var(--status-warn)] shrink-0 mt-0.5" />
            ) : null}
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-[var(--text-primary)] leading-tight">
                {toast.title}
              </div>
              {toast.subtitle && (
                <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {toast.subtitle}
                  {toast.points ? ` · +${toast.points} pts` : ''}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
