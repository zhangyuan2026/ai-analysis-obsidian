"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConfigManager = void 0;
const electron_store_1 = __importDefault(require("electron-store"));
const electron_log_1 = __importDefault(require("electron-log"));
const defaultConfig = {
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
class ConfigManager {
    store;
    constructor() {
        this.store = new electron_store_1.default({
            name: 'config',
            defaults: defaultConfig,
        });
    }
    async load() {
        electron_log_1.default.info('Loading configuration...');
    }
    get(key, defaultValue) {
        const keys = key.split('.');
        let value = this.store.store;
        for (const k of keys) {
            value = value?.[k];
            if (value === undefined) {
                return defaultValue;
            }
        }
        return value;
    }
    set(key, value) {
        // electron-store supports dot notation for nested keys
        this.store.set(key, value);
        electron_log_1.default.info(`Config set: ${key} = ${JSON.stringify(value)}`);
    }
    getAll() {
        return this.store.store;
    }
    reset() {
        this.store.clear();
        electron_log_1.default.info('Configuration reset to defaults');
    }
    exportConfig() {
        return JSON.stringify(this.store.store, null, 2);
    }
    importConfig(configJson) {
        try {
            const config = JSON.parse(configJson);
            this.store.set(config);
            electron_log_1.default.info('Configuration imported successfully');
            return true;
        }
        catch (error) {
            electron_log_1.default.error('Error importing configuration:', error);
            return false;
        }
    }
}
exports.ConfigManager = ConfigManager;
