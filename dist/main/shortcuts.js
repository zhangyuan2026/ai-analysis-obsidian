"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ShortcutManager = void 0;
const electron_1 = require("electron");
const electron_log_1 = __importDefault(require("electron-log"));
class ShortcutManager {
    registeredShortcuts = [];
    callback = null;
    register(accelerator, callback) {
        try {
            this.callback = callback;
            const success = electron_1.globalShortcut.register(accelerator, () => {
                if (this.callback) {
                    this.callback();
                }
            });
            if (success) {
                this.registeredShortcuts.push(accelerator);
                electron_log_1.default.info(`Shortcut registered: ${accelerator}`);
            }
            else {
                electron_log_1.default.warn(`Failed to register shortcut: ${accelerator}`);
            }
            return success;
        }
        catch (error) {
            electron_log_1.default.error(`Error registering shortcut ${accelerator}:`, error);
            return false;
        }
    }
    unregister(accelerator) {
        try {
            electron_1.globalShortcut.unregister(accelerator);
            this.registeredShortcuts = this.registeredShortcuts.filter(s => s !== accelerator);
            electron_log_1.default.info(`Shortcut unregistered: ${accelerator}`);
        }
        catch (error) {
            electron_log_1.default.error(`Error unregistering shortcut ${accelerator}:`, error);
        }
    }
    unregisterAll() {
        electron_1.globalShortcut.unregisterAll();
        this.registeredShortcuts = [];
        electron_log_1.default.info('All shortcuts unregistered');
    }
    isRegistered(accelerator) {
        return electron_1.globalShortcut.isRegistered(accelerator);
    }
}
exports.ShortcutManager = ShortcutManager;
