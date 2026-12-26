import { ChangeEvent, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  FolderOpen,
  Gamepad2,
  HardDrive,
  Maximize2,
  Palette,
  Power,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trophy,
  Upload,
  Volume2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  BiosEntry,
  FontId,
  GameEntry,
  HotkeyMapping,
  MusicTrackId,
  RetroAchievementsProfile,
  SettingsSection,
  SystemEntry,
  ThemeId,
  ThemeSettings,
  WifiNetwork,
} from '../types';
import { ConnectedGamepadInfo } from '../hooks/useGamepad';
import { PORTABLE_FOLDER_TREE } from '../data/catalog';
import { exportRetroArchAutoconfig } from '../services/storage';

interface SettingsOverlayProps {
  initialSection: SettingsSection;
  onClose: () => void;
  systems: SystemEntry[];
  games: GameEntry[];
  bios: BiosEntry[];
  emulatorAssignments: Record<string, string>;
  theme: ThemeSettings;
  hotkeys: HotkeyMapping;
  raProfile: RetroAchievementsProfile;
  gamepad: ConnectedGamepadInfo;
  wifiEnabled: boolean;
  wifiNetworks: WifiNetwork[];
  isFullscreen: boolean;
  onUpdateTheme: (patch: Partial<ThemeSettings>) => void;
  onUpdateEmulator: (systemId: string, emulator: string) => void;
  onToggleBiosPresent: (biosId: string, verifiedName?: string) => void;
  onScanAllBios: () => void;
  onUpdateHotkey: (key: keyof HotkeyMapping, value: string) => void;
  onUpdateRaProfile: (patch: Partial<RetroAchievementsProfile>) => void;
  onToggleWifi: () => void;
  onConnectWifi: (ssid: string) => void;
  onToggleFullscreen: () => void;
  onExportPortable: () => void;
  onImportPortable: (file: File) => void;
  onPowerAction: (action: 'restarting-frontend' | 'restarting-pc' | 'powered-off') => void;
  onNotify: (title: string, subtitle?: string) => void;
}

const NAV_ITEMS: { id: SettingsSection; label: string; icon: typeof Palette }[] = [
  { id: 'themes', label: 'Temas e Visual', icon: Palette },
  { id: 'emulators', label: 'Emuladores e Núcleos', icon: Cpu },
  { id: 'bios', label: 'Gerenciador de BIOS', icon: ShieldCheck },
  { id: 'controls', label: 'Controles e Hotkeys', icon: Gamepad2 },
  { id: 'achievements', label: 'RetroAchievements', icon: Trophy },
  { id: 'portability', label: 'Portabilidade', icon: HardDrive },
  { id: 'power', label: 'Sistema e Energia', icon: Power },
];

const THEME_PALETTES: { id: ThemeId; name: string; swatch: string; bg: string }[] = [
  { id: 'obsidian-amber', name: 'Obsidiana & Âmbar', swatch: '#e59a32', bg: '#0b0d10' },
  { id: 'graphite-crimson', name: 'Grafite & Carmesim', swatch: '#d94545', bg: '#0d0c0d' },
  { id: 'slate-cobalt', name: 'Ardósia & Cobalto', swatch: '#4c8dff', bg: '#090d14' },
  { id: 'moss-gold', name: 'Musgo & Ouro', swatch: '#d4b24c', bg: '#0a0f0c' },
  { id: 'light-museum', name: 'Papel & Tinta (Claro)', swatch: '#c46d1e', bg: '#f2f1ed' },
];

const FONT_OPTIONS: { id: FontId; label: string; preview: string }[] = [
  { id: 'barlow', label: 'Barlow Condensed', preview: 'Clássica de Console' },
  { id: 'outfit', label: 'Outfit', preview: 'Geométrica Moderna' },
  { id: 'archivo', label: 'Archivo', preview: 'Industrial Firme' },
];

const MUSIC_OPTIONS: { id: MusicTrackId; label: string }[] = [
  { id: 'off', label: 'Desligada' },
  { id: 'chiptune', label: 'Chiptune Suave' },
  { id: 'lofi', label: 'Lo-Fi Console' },
  { id: 'arcade', label: 'Arcade Atmosférico' },
];

const PAD_TEST_LABELS = [
  { idx: 0, label: 'A / Cruz' },
  { idx: 1, label: 'B / Círculo' },
  { idx: 2, label: 'X / Quad.' },
  { idx: 3, label: 'Y / Triâng.' },
  { idx: 4, label: 'L1 / LB' },
  { idx: 5, label: 'R1 / RB' },
  { idx: 8, label: 'Select' },
  { idx: 9, label: 'Start' },
  { idx: 12, label: '↑' },
  { idx: 13, label: '↓' },
  { idx: 14, label: '←' },
  { idx: 15, label: '→' },
];

export function SettingsOverlay({
  initialSection,
  onClose,
  systems,
  games,
  bios,
  emulatorAssignments,
  theme,
  hotkeys,
  raProfile,
  gamepad,
  wifiEnabled,
  wifiNetworks,
  isFullscreen,
  onUpdateTheme,
  onUpdateEmulator,
  onToggleBiosPresent,
  onScanAllBios,
  onUpdateHotkey,
  onUpdateRaProfile,
  onToggleWifi,
  onConnectWifi,
  onToggleFullscreen,
  onExportPortable,
  onImportPortable,
  onPowerAction,
  onNotify,
}: SettingsOverlayProps) {
  const [section, setSection] = useState<SettingsSection>(initialSection);
  const [scanningBios, setScanningBios] = useState(false);
  const [raUserInput, setRaUserInput] = useState(raProfile.username);
  const [raKeyInput, setRaKeyInput] = useState('');

  const missingRequiredCount = bios.filter((b) => b.required && !b.present).length;

  const totalAch = games.reduce((sum, g) => sum + g.achievements.length, 0);
  const unlockedPoints = games.reduce(
    (sum, g) =>
      sum +
      g.achievements
        .filter((a) => raProfile.unlockedIds.includes(a.id))
        .reduce((p, a) => p + a.points, 0),
    0
  );
  const totalPoints = games.reduce(
    (sum, g) => sum + g.achievements.reduce((p, a) => p + a.points, 0),
    0
  );

  const handleBiosUpload = (biosId: string, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onToggleBiosPresent(biosId, file.name);
  };

  const handleImportFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onImportPortable(file);
  };

  const handleRunBiosScan = () => {
    setScanningBios(true);
    window.setTimeout(() => {
      setScanningBios(false);
      onScanAllBios();
    }, 650);
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-black/70 flex items-center justify-center p-3 md:p-6 animate-fade-fast"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl h-[86vh] max-h-[760px] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-xl shadow-2xl overflow-hidden flex flex-col md:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left Navigation Sidebar */}
        <aside className="w-full md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 flex flex-col">
          <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
            <span className="font-display font-bold text-lg tracking-wide text-[var(--text-primary)]">
              Configurações
            </span>
            <button
              type="button"
              onClick={onClose}
              className="md:hidden w-8 h-8 rounded-lg hover:bg-[var(--bg-elevated)] flex items-center justify-center text-[var(--text-secondary)] cursor-pointer"
              aria-label="Fechar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <nav className="flex md:flex-col overflow-x-auto md:overflow-y-auto p-2 gap-1 retro-scroll">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium text-left transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="flex-1">{item.label}</span>
                  {item.id === 'bios' && missingRequiredCount > 0 && (
                    <span className="text-xs font-mono-tech text-[var(--status-warn)]">
                      {missingRequiredCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Content Panel */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          <div className="hidden md:flex items-center justify-between px-6 py-4 border-b border-[var(--border-subtle)] shrink-0">
            <h2 className="font-display font-bold text-2xl text-[var(--text-primary)]">
              {NAV_ITEMS.find((n) => n.id === section)?.label}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Fechar
            </button>
          </div>

          <div className="flex-1 overflow-y-auto retro-scroll p-6 space-y-6">
            {/* 1. TEMAS & VISUAL */}
            {section === 'themes' && (
              <>
                <div>
                  <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-3">
                    Paleta de Cores
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {THEME_PALETTES.map((t) => {
                      const active = theme.themeId === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => onUpdateTheme({ themeId: t.id })}
                          className={`flex items-center gap-3 p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                              : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)] bg-[var(--bg-canvas)]/50'
                          }`}
                        >
                          <div
                            className="w-9 h-9 rounded-md border border-white/15 flex items-end justify-end p-1 shrink-0"
                            style={{ backgroundColor: t.bg }}
                          >
                            <span
                              className="w-3.5 h-3.5 rounded-sm"
                              style={{ backgroundColor: t.swatch }}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                              {t.name}
                            </div>
                            <div className="text-xs text-[var(--text-muted)]">
                              {active ? 'Tema ativo' : 'Aplicar paleta'}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-[var(--border-subtle)]">
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-3">
                      Tipografia de Destaque
                    </h3>
                    <div className="space-y-2">
                      {FONT_OPTIONS.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => onUpdateTheme({ fontId: f.id })}
                          className={`w-full flex items-center justify-between px-4 py-2.5 rounded-lg border text-left cursor-pointer ${
                            theme.fontId === f.id
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                              : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          <span className="text-sm font-medium">{f.label}</span>
                          <span className="text-xs text-[var(--text-muted)]">{f.preview}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-3">
                        Layout do Carrossel
                      </h3>
                      <div className="grid grid-cols-2 gap-2">
                        {(
                          [
                            { id: 'horizontal', label: 'Horizontal' },
                            { id: 'vertical', label: 'Vertical' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => onUpdateTheme({ carouselLayout: opt.id })}
                            className={`py-2.5 px-3 text-sm font-medium rounded-lg border cursor-pointer ${
                              theme.carouselLayout === opt.id
                                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                                : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-2">
                        Música de Fundo da Interface
                      </h3>
                      <div className="grid grid-cols-2 gap-2">
                        {MUSIC_OPTIONS.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => onUpdateTheme({ musicTrack: m.id })}
                            className={`py-2 px-3 text-xs font-medium rounded-lg border cursor-pointer ${
                              theme.musicTrack === m.id
                                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                                : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-6">
                    <label className="flex items-center gap-2.5 text-sm text-[var(--text-primary)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={theme.scanlines}
                        onChange={(e) => onUpdateTheme({ scanlines: e.target.checked })}
                        className="accent-[var(--accent)] w-4 h-4"
                      />
                      Linhas CRT (Scanlines)
                    </label>
                    <label className="flex items-center gap-2.5 text-sm text-[var(--text-primary)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={theme.videoSnapAutoplay}
                        onChange={(e) => onUpdateTheme({ videoSnapAutoplay: e.target.checked })}
                        className="accent-[var(--accent)] w-4 h-4"
                      />
                      Autoplay de Vídeos Snap
                    </label>
                  </div>

                  <button
                    type="button"
                    onClick={onToggleFullscreen}
                    className="flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] cursor-pointer whitespace-nowrap"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    {isFullscreen ? 'Sair da Tela Cheia' : 'Ativar Tela Cheia Real'}
                  </button>
                </div>
              </>
            )}

            {/* 2. EMULADORES & NÚCLEOS */}
            {section === 'emulators' && (
              <div className="space-y-4">
                <p className="text-sm text-[var(--text-secondary)]">
                  Defina exatamente qual núcleo RetroArch ou emulador standalone será iniciado para cada console, sem abrir telas intermediárias ao clicar em Jogar.
                </p>
                <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-xl overflow-hidden">
                  {systems.map((sys) => (
                    <div
                      key={sys.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 bg-[var(--bg-canvas)]/40"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[var(--text-primary)]">
                          {sys.name}
                        </div>
                        <div className="text-xs font-mono-tech text-[var(--text-muted)]">
                          {sys.romFolder} · {sys.extensions.join(', ')}
                        </div>
                      </div>
                      <select
                        value={emulatorAssignments[sys.id] || sys.defaultEmulator}
                        onChange={(e) => onUpdateEmulator(sys.id, e.target.value)}
                        className="px-3 py-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] sm:w-64"
                      >
                        {sys.emulatorOptions.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 3. GERENCIADOR DE BIOS */}
            {section === 'bios' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm text-[var(--text-secondary)]">
                      Pasta dedicada <span className="font-mono-tech text-[var(--text-primary)]">./bios/</span> com checagem automática de integridade MD5.
                    </p>
                    {missingRequiredCount > 0 ? (
                      <div className="flex items-center gap-2 text-xs text-[var(--status-warn)] mt-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {missingRequiredCount}{' '}
                          {missingRequiredCount === 1
                            ? 'BIOS obrigatória ausente.'
                            : 'BIOS obrigatórias ausentes.'}{' '}
                          Adicione os arquivos abaixo para máxima compatibilidade.
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-xs text-[var(--status-ok)] mt-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Todas as BIOS obrigatórias estão verificadas e prontas.</span>
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleRunBiosScan}
                    disabled={scanningBios}
                    className="flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${scanningBios ? 'animate-spin' : ''}`} />
                    Verificar Pasta ./bios/
                  </button>
                </div>

                <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-xl overflow-hidden">
                  {bios.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 px-4 py-3.5 bg-[var(--bg-canvas)]/40"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-tech text-sm font-medium text-[var(--text-primary)]">
                            {item.filename}
                          </span>
                          <span className="text-xs text-[var(--text-muted)]">·</span>
                          <span className="text-xs text-[var(--text-secondary)]">
                            {item.systemLabel}
                          </span>
                          <span className="text-xs text-[var(--text-muted)]">·</span>
                          <span
                            className={`text-xs font-medium ${
                              item.present
                                ? 'text-[var(--status-ok)]'
                                : item.required
                                  ? 'text-[var(--status-warn)]'
                                  : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {item.present
                              ? 'Verificada'
                              : item.required
                                ? 'Ausente (Obrigatória)'
                                : 'Ausente (Opcional)'}
                          </span>
                        </div>
                        <div className="text-xs text-[var(--text-muted)] mt-1">
                          {item.note}
                        </div>
                        <div className="font-mono-tech text-[11px] text-[var(--text-muted)] mt-1 truncate">
                          {item.path} · MD5: {item.expectedMd5} · {item.sizeLabel}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <label className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] cursor-pointer whitespace-nowrap">
                          <Upload className="w-3.5 h-3.5" />
                          {item.present ? 'Substituir' : 'Selecionar Arquivo'}
                          <input
                            type="file"
                            className="hidden"
                            onChange={(e) => handleBiosUpload(item.id, e)}
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 4. CONTROLES & HOTKEYS */}
            {section === 'controls' && (
              <div className="space-y-6">
                <div className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[var(--text-muted)]">
                      Dispositivo Reconhecido (Autoconfig)
                    </div>
                    <div className="text-base font-semibold text-[var(--text-primary)] mt-0.5 truncate">
                      {gamepad.brandLabel}
                    </div>
                    <div className="font-mono-tech text-xs text-[var(--text-muted)] mt-0.5 truncate">
                      {gamepad.id}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      exportRetroArchAutoconfig(gamepad.brandLabel);
                      onNotify('Perfil autoconfig exportado (.cfg)', 'Salve em ./emulators/retroarch/autoconfig/');
                    }}
                    className="flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Exportar .cfg RetroArch
                  </button>
                </div>

                {/* Live Button Tester */}
                <div>
                  <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-2">
                    Testador de Botões ao Vivo
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] mb-3">
                    Conecte um controle Xbox, PlayStation ou Arcade USB e pressione qualquer botão para validar a resposta instantânea.
                  </p>
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                    {PAD_TEST_LABELS.map((btn) => {
                      const pressed = gamepad.buttonsPressed.includes(btn.idx);
                      return (
                        <div
                          key={btn.idx}
                          className={`py-2.5 px-2 text-center rounded-lg border text-xs font-mono-tech transition-colors ${
                            pressed
                              ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)] font-semibold'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]/40 text-[var(--text-secondary)]'
                          }`}
                        >
                          {btn.label}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Global Hotkeys */}
                <div className="pt-4 border-t border-[var(--border-subtle)]">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-3">
                    Atalhos Globais (Hotkeys)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(
                      [
                        { key: 'saveState', label: 'Salvar Estado (Save State)' },
                        { key: 'loadState', label: 'Carregar Estado (Load State)' },
                        { key: 'fastForward', label: 'Avançar Rápido (2x)' },
                        { key: 'screenshot', label: 'Capturar Tela (Screenshot)' },
                        { key: 'resetGame', label: 'Reiniciar Jogo' },
                        { key: 'exitGame', label: 'Sair e Voltar ao Menu' },
                      ] as { key: keyof HotkeyMapping; label: string }[]
                    ).map((hk) => (
                      <div key={hk.key} className="flex flex-col gap-1">
                        <label className="text-xs text-[var(--text-secondary)]">{hk.label}</label>
                        <input
                          type="text"
                          value={hotkeys[hk.key]}
                          onChange={(e) => onUpdateHotkey(hk.key, e.target.value)}
                          className="px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] font-mono-tech text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 5. RETROACHIEVEMENTS */}
            {section === 'achievements' && (
              <div className="space-y-6">
                <div className="p-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="text-xs text-[var(--text-muted)]">Conta RetroAchievements</div>
                      <div className="font-display font-bold text-2xl text-[var(--text-primary)]">
                        {raProfile.connected ? raProfile.username : 'Desconectado'}
                      </div>
                      <div className="text-xs text-[var(--text-secondary)] mt-1 tabular-nums">
                        {raProfile.unlockedIds.length} de {totalAch} conquistas · {unlockedPoints} / {totalPoints} pontos
                      </div>
                    </div>
                    <label className="flex items-center gap-2 text-xs font-medium text-[var(--text-primary)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={raProfile.hardcoreMode}
                        onChange={(e) => onUpdateRaProfile({ hardcoreMode: e.target.checked })}
                        className="accent-[var(--accent)] w-4 h-4"
                      />
                      Modo Hardcore (sem Save State)
                    </label>
                  </div>

                  <div className="w-full h-2 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                    <div
                      className="h-full bg-[var(--accent)] transition-all duration-300"
                      style={{
                        width: `${totalPoints > 0 ? Math.min(100, (unlockedPoints / totalPoints) * 100) : 0}%`,
                      }}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                    <input
                      type="text"
                      value={raUserInput}
                      onChange={(e) => setRaUserInput(e.target.value)}
                      placeholder="Usuário RetroAchievements"
                      className="px-3 py-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                    />
                    <input
                      type="password"
                      value={raKeyInput}
                      onChange={(e) => setRaKeyInput(e.target.value)}
                      placeholder="Chave Web API (opcional)"
                      className="px-3 py-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!raUserInput.trim()) return;
                        onUpdateRaProfile({
                          connected: true,
                          username: raUserInput.trim(),
                          apiKeyMasked: raKeyInput
                            ? `••••••••${raKeyInput.slice(-4)}`
                            : raProfile.apiKeyMasked,
                        });
                        onNotify('Perfil RetroAchievements atualizado', raUserInput.trim());
                      }}
                      className="px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] cursor-pointer"
                    >
                      Salvar Conta
                    </button>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-3">
                    Conquistas da Biblioteca
                  </h3>
                  <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-xl overflow-hidden max-h-72 overflow-y-auto retro-scroll">
                    {games.flatMap((g) =>
                      g.achievements.map((a) => {
                        const unlocked = raProfile.unlockedIds.includes(a.id);
                        return (
                          <div
                            key={a.id}
                            className="flex items-center justify-between gap-3 px-4 py-3 bg-[var(--bg-canvas)]/40"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <Trophy
                                  className={`w-3.5 h-3.5 shrink-0 ${
                                    unlocked ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                                  }`}
                                />
                                <span
                                  className={`text-sm font-medium truncate ${
                                    unlocked ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'
                                  }`}
                                >
                                  {a.title}
                                </span>
                                <span className="text-xs text-[var(--text-muted)]">· {g.title}</span>
                              </div>
                              <div className="text-xs text-[var(--text-muted)] mt-0.5 pl-5">
                                {a.description}
                              </div>
                            </div>
                            <span
                              className={`text-xs font-mono-tech shrink-0 ${
                                unlocked ? 'text-[var(--accent)] font-semibold' : 'text-[var(--text-muted)]'
                              }`}
                            >
                              {unlocked ? `✓ ${a.points} pts` : `${a.points} pts`}
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* 6. PORTABILIDADE */}
            {section === 'portability' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-[var(--text-secondary)] max-w-xl">
                    Todos os caminhos de ROMs, BIOS, saves e emuladores utilizam referências relativas a partir da pasta raiz <span className="font-mono-tech text-[var(--text-primary)]">./NeoBat/</span>. Você pode copiar o sistema inteiro para um HD externo ou pen drive sem reconfigurar nada.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onExportPortable}
                      className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Exportar Backup JSON
                    </button>
                    <label className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] cursor-pointer whitespace-nowrap">
                      <Upload className="w-3.5 h-3.5" />
                      Importar Backup
                      <input
                        type="file"
                        accept=".json"
                        className="hidden"
                        onChange={handleImportFile}
                      />
                    </label>
                  </div>
                </div>

                <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-xl overflow-hidden">
                  {PORTABLE_FOLDER_TREE.map((folder) => (
                    <div
                      key={folder.path}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 bg-[var(--bg-canvas)]/40"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <FolderOpen className="w-4 h-4 text-[var(--accent)] mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <div className="font-mono-tech text-xs font-medium text-[var(--text-primary)]">
                            {folder.path}
                          </div>
                          <div className="text-xs text-[var(--text-muted)] mt-0.5">
                            {folder.role}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono-tech text-xs text-[var(--text-secondary)] shrink-0 pl-6 sm:pl-0">
                        {folder.size}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 7. SISTEMA & ENERGIA */}
            {section === 'power' && (
              <div className="space-y-6">
                {/* Audio */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
                      <span className="flex items-center gap-1.5">
                        <Volume2 className="w-3.5 h-3.5" />
                        Volume Geral
                      </span>
                      <span className="font-mono-tech text-[var(--text-primary)]">
                        {theme.masterVolume}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={theme.masterVolume}
                      onChange={(e) => onUpdateTheme({ masterVolume: Number(e.target.value) })}
                      className="w-full accent-[var(--accent)]"
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
                      <span>Volume da Música de Fundo</span>
                      <span className="font-mono-tech text-[var(--text-primary)]">
                        {theme.musicVolume}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={theme.musicVolume}
                      onChange={(e) => onUpdateTheme({ musicVolume: Number(e.target.value) })}
                      className="w-full accent-[var(--accent)]"
                    />
                  </div>
                </div>

                {/* Wi-Fi */}
                <div className="pt-4 border-t border-[var(--border-subtle)] space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {wifiEnabled ? (
                        <Wifi className="w-4 h-4 text-[var(--status-ok)]" />
                      ) : (
                        <WifiOff className="w-4 h-4 text-[var(--text-muted)]" />
                      )}
                      <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                        Rede Wi-Fi
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={onToggleWifi}
                      className="px-3 py-1.5 text-xs font-medium rounded-md border border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] cursor-pointer"
                    >
                      {wifiEnabled ? 'Desativar Wi-Fi' : 'Ativar Wi-Fi'}
                    </button>
                  </div>

                  {wifiEnabled && (
                    <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-xl overflow-hidden">
                      {wifiNetworks.map((net) => (
                        <div
                          key={net.ssid}
                          className="flex items-center justify-between px-4 py-2.5 bg-[var(--bg-canvas)]/40"
                        >
                          <div>
                            <div className="text-sm text-[var(--text-primary)] font-medium">
                              {net.ssid}
                            </div>
                            <div className="text-xs text-[var(--text-muted)] tabular-nums">
                              Sinal {net.signal}% · {net.secured ? 'Protegida' : 'Aberta'}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onConnectWifi(net.ssid)}
                            className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                              net.connected
                                ? 'text-[var(--status-ok)] bg-[var(--bg-elevated)]'
                                : 'border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                            }`}
                          >
                            {net.connected ? 'Conectada' : 'Conectar'}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Power Options */}
                <div className="pt-4 border-t border-[var(--border-subtle)] space-y-3">
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    Opções de Energia
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <button
                      type="button"
                      onClick={() => onPowerAction('restarting-frontend')}
                      className="flex flex-col items-start gap-1.5 p-4 rounded-xl border border-[var(--border-subtle)] hover:border-[var(--accent)] hover:bg-[var(--bg-elevated)] text-left transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-4 h-4 text-[var(--accent)]" />
                      <span className="text-sm font-medium text-[var(--text-primary)]">
                        Reiniciar Frontend
                      </span>
                      <span className="text-xs text-[var(--text-muted)]">
                        Recarrega o catálogo e o tema.
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onPowerAction('restarting-pc')}
                      className="flex flex-col items-start gap-1.5 p-4 rounded-xl border border-[var(--border-subtle)] hover:border-[var(--status-warn)] hover:bg-[var(--bg-elevated)] text-left transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4 text-[var(--status-warn)]" />
                      <span className="text-sm font-medium text-[var(--text-primary)]">
                        Reiniciar PC
                      </span>
                      <span className="text-xs text-[var(--text-muted)]">
                        Reinicia a máquina direto pelo controle.
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onPowerAction('powered-off')}
                      className="flex flex-col items-start gap-1.5 p-4 rounded-xl border border-[var(--border-subtle)] hover:border-[var(--status-err)] hover:bg-[var(--bg-elevated)] text-left transition-colors cursor-pointer"
                    >
                      <Power className="w-4 h-4 text-[var(--status-err)]" />
                      <span className="text-sm font-medium text-[var(--text-primary)]">
                        Desligar Máquina
                      </span>
                      <span className="text-xs text-[var(--text-muted)]">
                        Encerra a sessão com segurança.
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
