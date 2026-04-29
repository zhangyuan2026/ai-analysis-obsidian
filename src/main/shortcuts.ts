import { globalShortcut } from 'electron';
import log from 'electron-log';

export class ShortcutManager {
  private registeredShortcuts: string[] = [];
  private callback: (() => void) | null = null;

  register(accelerator: string, callback: () => void): boolean {
    try {
      this.callback = callback;
      const success = globalShortcut.register(accelerator, () => {
        if (this.callback) {
          this.callback();
        }
      });

      if (success) {
        this.registeredShortcuts.push(accelerator);
        log.info(`Shortcut registered: ${accelerator}`);
      } else {
        log.warn(`Failed to register shortcut: ${accelerator}`);
      }

      return success;
    } catch (error) {
      log.error(`Error registering shortcut ${accelerator}:`, error);
      return false;
    }
  }

  unregister(accelerator: string): void {
    try {
      globalShortcut.unregister(accelerator);
      this.registeredShortcuts = this.registeredShortcuts.filter(s => s !== accelerator);
      log.info(`Shortcut unregistered: ${accelerator}`);
    } catch (error) {
      log.error(`Error unregistering shortcut ${accelerator}:`, error);
    }
  }

  unregisterAll(): void {
    globalShortcut.unregisterAll();
    this.registeredShortcuts = [];
    log.info('All shortcuts unregistered');
  }

  isRegistered(accelerator: string): boolean {
    return globalShortcut.isRegistered(accelerator);
  }
}
