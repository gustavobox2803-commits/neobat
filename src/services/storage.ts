import { AppPersistedState } from '../types';

const STORAGE_KEY = 'neobat_frontend_state_v1';

export function loadPersistedState(): Partial<AppPersistedState> | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<AppPersistedState>;
  } catch {
    return null;
  }
}

export function savePersistedState(state: AppPersistedState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function exportPortableConfig(state: AppPersistedState): void {
  const payload = {
    app: 'NeoBat',
    portableRoot: './NeoBat',
    exportedAt: new Date().toISOString(),
    state,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'neobat-config.json';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function exportRetroArchAutoconfig(deviceName: string): void {
  const sanitized = deviceName.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  const content = [
    `# Autoconfig gerado pelo NeoBat`,
    `input_driver = "xinput"`,
    `input_device = "${deviceName}"`,
    `input_vendor_id = "1118"`,
    `input_product_id = "654"`,
    `input_b_btn = "0"`,
    `input_a_btn = "1"`,
    `input_y_btn = "2"`,
    `input_x_btn = "3"`,
    `input_l_btn = "4"`,
    `input_r_btn = "5"`,
    `input_select_btn = "6"`,
    `input_start_btn = "7"`,
    `input_enable_hotkey_btn = "6"`,
    `input_exit_emulator_btn = "7"`,
    `input_save_state_btn = "5"`,
    `input_load_state_btn = "4"`,
    `input_toggle_fast_forward_axis = "+0"`,
    `input_screenshot_btn = "1"`,
  ].join('\n');

  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${sanitized || 'controle'}.cfg`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
