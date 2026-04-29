import { app, BrowserWindow, globalShortcut, ipcMain, clipboard, Notification, dialog } from 'electron';
import path from 'path';
import log from 'electron-log';
import { WindowManager } from './windowManager.js';
import { TrayManager } from './tray.js';
import { ShortcutManager } from './shortcuts.js';
import { ClipboardMonitor } from './clipboardMonitor.js';
import { ConversationAnalyzer } from './analyzer.js';
import { NoteGenerator } from './noteGenerator.js';
import { KnowledgeIndexer } from './knowledgeIndexer.js';
import { ConfigManager } from './config.js';

// Configure logging
log.transports.file.level = 'info';
log.transports.console.level = 'debug';
log.info('Application starting...');

// Global exception handler
process.on('uncaughtException', (error) => {
  log.error('Uncaught Exception:', error);
  app.exit(1);
});

process.on('unhandledRejection', (reason) => {
  log.error('Unhandled Rejection:', reason);
});

class Application {
  private windowManager: WindowManager;
  private trayManager: TrayManager;
  private shortcutManager: ShortcutManager;
  private clipboardMonitor: ClipboardMonitor;
  private analyzer: ConversationAnalyzer;
  private noteGenerator: NoteGenerator;
  private knowledgeIndexer: KnowledgeIndexer;
  private configManager: ConfigManager;
  private isQuitting = false;

  constructor() {
    this.configManager = new ConfigManager();
    this.knowledgeIndexer = new KnowledgeIndexer();
    this.analyzer = new ConversationAnalyzer();
    this.noteGenerator = new NoteGenerator(this.configManager, this.knowledgeIndexer);
    this.windowManager = new WindowManager();
    this.trayManager = new TrayManager({
      onClick: this.onTrayClick.bind(this),
      onRightClick: this.onTrayRightClick.bind(this),
      onTriggerCapture: this.onShortcutTriggered.bind(this),
      onOpenSettings: this.onOpenSettings.bind(this),
      onQuit: this.onQuit.bind(this),
    });
    this.clipboardMonitor = new ClipboardMonitor(this.onClipboardCapture.bind(this));
    this.shortcutManager = new ShortcutManager();
  }

  async initialize(): Promise<void> {
    log.info('Initializing application...');

    // Initialize config
    await this.configManager.load();
    log.info('Config loaded');

    // Initialize database
    await this.knowledgeIndexer.initialize();
    log.info('Knowledge indexer initialized');

    // Create main window (hidden by default)
    await this.windowManager.createMainWindow();
    log.info('Main window created');

    // Create tray icon
    this.trayManager.create();
    log.info('Tray created');

    // Register global shortcuts
    const shortcut = this.configManager.get('capture.triggerShortcut', 'CommandOrControl+Shift+S');
    this.shortcutManager.register(shortcut, this.onShortcutTriggered.bind(this));
    log.info(`Global shortcut registered: ${shortcut}`);

    // Start clipboard monitor if enabled
    if (this.configManager.get('capture.autoEnabled', false)) {
      const interval = this.configManager.get('capture.autoInterval', 10000);
      this.clipboardMonitor.start(interval);
      log.info(`Clipboard monitor started with interval: ${interval}ms`);
    }

    log.info('Application initialized successfully');
  }

  private onTrayClick(): void {
    if (this.windowManager.isMainWindowVisible()) {
      this.windowManager.hideMainWindow();
    } else {
      this.windowManager.showMainWindow();
    }
  }

  private onTrayRightClick(): void {
    this.trayManager.showContextMenu();
  }

  private onOpenSettings(): void {
    this.windowManager.showMainWindow();
    // Focus on settings tab - this would need IPC to renderer
  }

  private onQuit(): void {
    this.isQuitting = true;
    app.quit();
  }

  private onShortcutTriggered(): void {
    log.info('Global shortcut triggered');
    this.captureConversation();
  }

  private onClipboardCapture(content: string): void {
    log.info('Clipboard capture triggered via auto-monitor');
    // 触发实际的捕获流程，并传递内容以避免时序问题
    this.captureConversation('clipboard', content);
  }

  async captureConversation(source: 'clipboard' | 'manual' | 'browser' = 'clipboard', content?: string): Promise<void> {
    let capturedContent: string;

    if (source === 'clipboard') {
      // 如果传入了 content（从 ClipboardMonitor 自动捕获），直接使用
      // 否则读取剪贴板（手动快捷键触发）
      if (content) {
        capturedContent = content;
      } else {
        // 延迟等待剪贴板更新完成（增加延迟确保 Ctrl+C 完成）
        await new Promise(resolve => setTimeout(resolve, 200));
        capturedContent = clipboard.readText();
      }
      // 更新 ClipboardMonitor 的 lastContent，避免重复捕获同样的内容
      this.clipboardMonitor.updateLastContent(capturedContent);
    } else if (source === 'browser') {
      // Will be handled by browser extension via IPC
      capturedContent = await this.waitForBrowserContent();
    } else {
      // Manual - content should be passed as argument
      if (!content) {
        this.windowManager.showMainWindow();
        return;
      }
      capturedContent = content;
    }

    if (!capturedContent || capturedContent.trim().length === 0) {
      log.info('Content is empty, skipping capture');
      // 即使内容为空，也更新 lastContent 避免重复检测
      this.clipboardMonitor.markContentAsSeen();
      return;
    }

    this.trayManager.updateStatus('capturing');
    log.info(`Captured content (${capturedContent.length} chars): ${capturedContent.substring(0, 100)}...`);

    // Analyze conversation
    log.info('Starting analyze...');
    const analysis = this.analyzer.analyze(capturedContent);
    log.info(`Analysis complete: type=${analysis.type}, valuable=${analysis.isValuable}, confidence=${analysis.confidence}`);

    if (!analysis.isValuable) {
      log.info('Conversation not valuable, skipping');
      // 标记为已处理，避免下次重复检测
      this.clipboardMonitor.markContentAsSeen();
      this.trayManager.updateStatus('idle');
      return;
    }

    log.info('Updating status to analyzing...');
    this.trayManager.updateStatus('analyzing');
    console.log('DEBUG: After updateStatus, about to generate note');
    log.info('About to generate note...');

    // Generate note
    let note: any;
    try {
      log.info('Calling noteGenerator.generate...');
      note = await this.noteGenerator.generate(analysis);
      log.info(`Note generated: ${note.title}`);
    } catch (error) {
      log.error('Error generating note:', error);
      this.trayManager.updateStatus('idle');
      return;
    }

    log.info('Checking for duplicates...');

    // Check for duplicates
    let duplicates: any[] = [];
    try {
      duplicates = await this.knowledgeIndexer.findSimilar(note);
      log.info(`Duplicate check: ${duplicates.length} similar notes found`);
    } catch (error) {
      log.error('Error checking duplicates:', error);
    }

    if (duplicates.length > 0) {
      const bestMatch = duplicates[0]!;
      if (bestMatch.similarity && bestMatch.similarity > 0.85) {
        // Auto merge
        await this.noteGenerator.mergeNotes(bestMatch.id, note);
        this.showNotification('知识已自动合并', `已合并相似笔记`);
      } else {
        // Notify user
        this.showNotification('发现相似笔记', `相似度 ${Math.round((bestMatch.similarity || 0) * 100)}%，请确认`);
        this.windowManager.showDuplicateDialog(note, bestMatch);
      }
      // 标记已处理
      this.clipboardMonitor.markContentAsSeen();
      this.trayManager.updateStatus('idle');
      return;
    }

    // Save note
    log.info('Starting note save process...');
    try {
      log.info(`Vault path: ${this.configManager.get('obsidian.vaultPath', 'NOT SET')}`);
      const savedPath = await this.noteGenerator.saveNote(note);
      log.info(`Note saved to: ${savedPath}`);
      await this.knowledgeIndexer.indexNote(note, savedPath);
      log.info('Note indexed successfully');

      this.trayManager.updateStatus('saved');
      this.showNotification('知识已保存', note.title);
    } catch (error) {
      log.error('Error saving note:', error);
      this.trayManager.updateStatus('idle');
      this.showNotification('保存失败', String(error));
    }

    // Reset status after delay
    setTimeout(() => {
      this.trayManager.updateStatus('idle');
    }, 3000);
  }

  private waitForBrowserContent(): Promise<string> {
    return new Promise((resolve) => {
      ipcMain.once('browser-content', (_event, content: string) => {
        resolve(content);
      });
    });
  }

  private showNotification(title: string, body: string): void {
    if (Notification.isSupported()) {
      new Notification({ title, body }).show();
    }
  }

  async shutdown(): Promise<void> {
    log.info('Application shutting down...');
    this.isQuitting = true;

    this.clipboardMonitor.stop();
    this.shortcutManager.unregisterAll();
    this.trayManager.destroy();
    await this.windowManager.destroyAll();

    log.info('Application shutdown complete');
  }
}

// Application entry point
const application = new Application();

app.whenReady().then(async () => {
  await application.initialize();
});

app.on('window-all-closed', () => {
  // On macOS it's common to keep the app running
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    application.initialize();
  }
});

app.on('before-quit', () => {
  application.shutdown();
});

// IPC handlers
ipcMain.handle('capture-manual', async (_event, content: string) => {
  log.info(`IPC capture-manual received content: ${content ? content.substring(0, 50) + '...' : 'EMPTY'}`);
  await application.captureConversation('manual', content);
});

ipcMain.handle('get-config', async () => {
  return application['configManager'].getAll();
});

ipcMain.handle('set-config', async (_event, key: string, value: unknown) => {
  application['configManager'].set(key, value);
});

ipcMain.handle('select-folder', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openDirectory'],
    title: '选择 Obsidian Vault 文件夹',
  });

  if (result.canceled || result.filePaths.length === 0) {
    return null;
  }

  return result.filePaths[0];
});

ipcMain.handle('get-knowledge-base', async () => {
  return application['knowledgeIndexer'].getAllNotes();
});

ipcMain.handle('search-notes', async (_event, query: string) => {
  return application['knowledgeIndexer'].search(query);
});

ipcMain.handle('get-analysis-queue', async () => {
  return application['knowledgeIndexer'].getPendingAnalysis();
});

ipcMain.handle('confirm-low-confidence', async (_event, noteId: string) => {
  // Remove from pending queue - note was already saved during initial analysis
  await application['knowledgeIndexer'].removePending(noteId);
});

ipcMain.handle('discard-low-confidence', async (_event, noteId: string) => {
  await application['knowledgeIndexer'].removePending(noteId);
});
