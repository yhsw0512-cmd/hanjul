export interface Settings {
  /** 개인 Anthropic API 키. 이 기기에만 저장되고 Anthropic API로만 보낸다. */
  apiKey: string;
  fontSize: number;
}

const KEY = 'dokhae:settings';
const DEFAULTS: Settings = { apiKey: '', fontSize: 18 };

export function loadSettings(): Settings {
  try {
    return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>) };
  } catch {
    return DEFAULTS;
  }
}

export function saveSettings(s: Settings): void {
  localStorage.setItem(KEY, JSON.stringify(s));
}
