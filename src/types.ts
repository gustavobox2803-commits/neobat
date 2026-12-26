export type ThemeId =
  | 'obsidian-amber'
  | 'graphite-crimson'
  | 'slate-cobalt'
  | 'moss-gold'
  | 'light-museum';

export type FontId = 'barlow' | 'outfit' | 'archivo';
export type CarouselLayout = 'horizontal' | 'vertical';
export type BoxArtMode = '2d' | '3d';
export type MusicTrackId = 'off' | 'chiptune' | 'lofi' | 'arcade';
export type GameGenre =
  | 'Plataforma'
  | 'Ação'
  | 'RPG'
  | 'Luta'
  | 'Corrida'
  | 'Aventura'
  | 'Tiro'
  | 'Esportes'
  | 'Puzzle';

export type SnapSceneType =
  | 'platform'
  | 'fighting'
  | 'racing'
  | 'shooter'
  | 'rpg'
  | 'adventure';

export type MiniEngineType = 'shooter' | 'runner' | 'breaker' | 'maze';

export interface SystemEntry {
  id: string;
  name: string;
  shortName: string;
  manufacturer: string;
  releaseYear: number;
  romFolder: string;
  extensions: string[];
  backdropImage?: string;
  accentHex: string;
  gradientFrom: string;
  gradientTo: string;
  emulatorOptions: string[];
  defaultEmulator: string;
  requiredBiosIds: string[];
  description: string;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  points: number;
  triggerType: 'launch' | 'score' | 'savestate' | 'screenshot' | 'time';
  threshold?: number;
}

export interface GameEntry {
  id: string;
  systemId: string;
  title: string;
  genre: GameGenre;
  year: number;
  players: string;
  developer: string;
  publisher: string;
  rating: number;
  romPath: string;
  description: string;
  accentHex: string;
  coverSecondaryHex: string;
  snapScene: SnapSceneType;
  miniEngine: MiniEngineType;
  favorite?: boolean;
  isPort?: boolean;
  launchArgs?: string;
  executableType?: '.exe' | '.bat' | '.sh' | 'ROM';
  playCount?: number;
  lastPlayedAt?: number;
  totalMinutes?: number;
  achievements: AchievementDef[];
}

export interface BiosEntry {
  id: string;
  filename: string;
  systemId: string;
  systemLabel: string;
  path: string;
  expectedMd5: string;
  sizeLabel: string;
  required: boolean;
  present: boolean;
  note: string;
}

export interface HotkeyMapping {
  saveState: string;
  loadState: string;
  fastForward: string;
  screenshot: string;
  resetGame: string;
  exitGame: string;
  openSearch: string;
  toggleFullscreen: string;
}

export interface WifiNetwork {
  ssid: string;
  signal: number;
  secured: boolean;
  connected: boolean;
}

export interface RetroAchievementsProfile {
  connected: boolean;
  username: string;
  apiKeyMasked: string;
  hardcoreMode: boolean;
  unlockedIds: string[];
}

export interface ThemeSettings {
  themeId: ThemeId;
  fontId: FontId;
  carouselLayout: CarouselLayout;
  boxArtMode: BoxArtMode;
  musicTrack: MusicTrackId;
  masterVolume: number;
  musicVolume: number;
  sfxEnabled: boolean;
  scanlines: boolean;
  videoSnapAutoplay: boolean;
}

export interface AppPersistedState {
  games: GameEntry[];
  bios: BiosEntry[];
  emulatorAssignments: Record<string, string>;
  theme: ThemeSettings;
  hotkeys: HotkeyMapping;
  raProfile: RetroAchievementsProfile;
  wifiEnabled: boolean;
  wifiNetworks: WifiNetwork[];
  activeProfileName: string;
}

export type ActiveTab = 'systems' | 'all' | 'favorites' | 'recent';

export type SettingsSection =
  | 'themes'
  | 'emulators'
  | 'bios'
  | 'controls'
  | 'achievements'
  | 'portability'
  | 'power';

export type PowerState = 'running' | 'restarting-frontend' | 'restarting-pc' | 'powered-off';

export interface ToastMessage {
  id: string;
  kind: 'info' | 'achievement' | 'warning' | 'success';
  title: string;
  subtitle?: string;
  points?: number;
}
