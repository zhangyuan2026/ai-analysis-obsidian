import Store from 'electron-store';
import log from 'electron-log';

interface AppConfig {
  obsidian: {
    vaultPath: string;
    storageDir: string;
  };
  ai: {
    provider: 'openai' | 'anthropic' | 'ollama' | 'none';
    apiKey: string;
    model: string;
    customPrompt: string;
  };
  capture: {
    mode: 'clipboard' | 'browser' | 'shortcut';
    autoEnabled: boolean;
    autoInterval: number;
    captureDepth: number;
    triggerShortcut: string;
  };
  behavior: {
    autoSave: boolean;
    lowConfidenceHandling: 'discard' | 'queue' | 'save';
    notifyOnSave: boolean;
    startMinimized: boolean;
    launchAtStartup: boolean;
  };
}

const defaultConfig: AppConfig = {
  obsidian: {
    vaultPath: '',
    storageDir: 'AI对话知识库',
  },
  ai: {
    provider: 'none',
    apiKey: '',
    model: 'gpt-4o-mini',
    customPrompt: '',
  },
  capture: {
    mode: 'clipboard',
    autoEnabled: false,
    autoInterval: 10000,
    captureDepth: 3,
    triggerShortcut: 'CommandOrControl+Shift+S',
  },
  behavior: {
    autoSave: true,
    lowConfidenceHandling: 'queue',
    notifyOnSave: true,
    startMinimized: false,
    launchAtStartup: false,
  },
};

export class ConfigManager {
  private store: Store<AppConfig>;

  constructor() {
    this.store = new Store<AppConfig>({
      name: 'config',
      defaults: defaultConfig,
    });
  }

  async load(): Promise<void> {
    log.info('Loading configuration...');
  }

  get<K extends keyof AppConfig>(key: K): AppConfig[K];
  get<T>(key: string, defaultValue?: T): T;
  get<T = unknown>(key: string, defaultValue?: T): T {
    const keys = key.split('.');
    let value: unknown = this.store.store;

    for (const k of keys) {
      value = (value as Record<string, unknown>)?.[k];
      if (value === undefined) {
        return defaultValue as T;
      }
    }

    return value as T;
  }

  set<K extends keyof AppConfig>(key: K, value: AppConfig[K]): void;
  set(key: string, value: unknown): void;
  set(key: string, value: unknown): void {
    // electron-store supports dot notation for nested keys
    this.store.set(key, value);
    log.info(`Config set: ${key} = ${JSON.stringify(value)}`);
  }

  getAll(): AppConfig {
    return this.store.store;
  }

  reset(): void {
    this.store.clear();
    log.info('Configuration reset to defaults');
  }

  exportConfig(): string {
    return JSON.stringify(this.store.store, null, 2);
  }

  importConfig(configJson: string): boolean {
    try {
      const config = JSON.parse(configJson);
      this.store.set(config);
      log.info('Configuration imported successfully');
      return true;
    } catch (error) {
      log.error('Error importing configuration:', error);
      return false;
    }
  }
}
