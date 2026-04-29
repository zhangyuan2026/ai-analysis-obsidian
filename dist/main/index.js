"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
const electron_log_1 = __importDefault(require("electron-log"));
const windowManager_js_1 = require("./windowManager.js");
const tray_js_1 = require("./tray.js");
const shortcuts_js_1 = require("./shortcuts.js");
const clipboardMonitor_js_1 = require("./clipboardMonitor.js");
const analyzer_js_1 = require("./analyzer.js");
const noteGenerator_js_1 = require("./noteGenerator.js");
const knowledgeIndexer_js_1 = require("./knowledgeIndexer.js");
const config_js_1 = require("./config.js");
// Configure logging
electron_log_1.default.transports.file.level = 'info';
electron_log_1.default.transports.console.level = 'debug';
electron_log_1.default.info('Application starting...');
// Global exception handler
process.on('uncaughtException', (error) => {
    electron_log_1.default.error('Uncaught Exception:', error);
    electron_1.app.exit(1);
});
process.on('unhandledRejection', (reason) => {
    electron_log_1.default.error('Unhandled Rejection:', reason);
});
class Application {
    windowManager;
    trayManager;
    shortcutManager;
    clipboardMonitor;
    analyzer;
    noteGenerator;
    knowledgeIndexer;
    configManager;
    isQuitting = false;
    constructor() {
        this.configManager = new config_js_1.ConfigManager();
        this.knowledgeIndexer = new knowledgeIndexer_js_1.KnowledgeIndexer();
        this.analyzer = new analyzer_js_1.ConversationAnalyzer();
        this.noteGenerator = new noteGenerator_js_1.NoteGenerator(this.configManager, this.knowledgeIndexer);
        this.windowManager = new windowManager_js_1.WindowManager();
        this.trayManager = new tray_js_1.TrayManager({
            onClick: this.onTrayClick.bind(this),
            onRightClick: this.onTrayRightClick.bind(this),
            onTriggerCapture: this.onShortcutTriggered.bind(this),
            onOpenSettings: this.onOpenSettings.bind(this),
            onQuit: this.onQuit.bind(this),
        });
        this.clipboardMonitor = new clipboardMonitor_js_1.ClipboardMonitor(this.onClipboardCapture.bind(this));
        this.shortcutManager = new shortcuts_js_1.ShortcutManager();
    }
    async initialize() {
        electron_log_1.default.info('Initializing application...');
        // Initialize config
        await this.configManager.load();
        electron_log_1.default.info('Config loaded');
        // Initialize database
        await this.knowledgeIndexer.initialize();
        electron_log_1.default.info('Knowledge indexer initialized');
        // Create main window (hidden by default)
        await this.windowManager.createMainWindow();
        electron_log_1.default.info('Main window created');
        // Create tray icon
        this.trayManager.create();
        electron_log_1.default.info('Tray created');
        // Register global shortcuts
        const shortcut = this.configManager.get('capture.triggerShortcut', 'CommandOrControl+Shift+S');
        this.shortcutManager.register(shortcut, this.onShortcutTriggered.bind(this));
        electron_log_1.default.info(`Global shortcut registered: ${shortcut}`);
        // Start clipboard monitor if enabled
        if (this.configManager.get('capture.autoEnabled', false)) {
            const interval = this.configManager.get('capture.autoInterval', 10000);
            this.clipboardMonitor.start(interval);
            electron_log_1.default.info(`Clipboard monitor started with interval: ${interval}ms`);
        }
        electron_log_1.default.info('Application initialized successfully');
    }
    onTrayClick() {
        if (this.windowManager.isMainWindowVisible()) {
            this.windowManager.hideMainWindow();
        }
        else {
            this.windowManager.showMainWindow();
        }
    }
    onTrayRightClick() {
        this.trayManager.showContextMenu();
    }
    onOpenSettings() {
        this.windowManager.showMainWindow();
        // Focus on settings tab - this would need IPC to renderer
    }
    onQuit() {
        this.isQuitting = true;
        electron_1.app.quit();
    }
    onShortcutTriggered() {
        electron_log_1.default.info('Global shortcut triggered');
        this.captureConversation();
    }
    onClipboardCapture(content) {
        electron_log_1.default.info('Clipboard capture triggered via auto-monitor');
        // 触发实际的捕获流程，并传递内容以避免时序问题
        this.captureConversation('clipboard', content);
    }
    async captureConversation(source = 'clipboard', content) {
        let capturedContent;
        if (source === 'clipboard') {
            // 如果传入了 content（从 ClipboardMonitor 自动捕获），直接使用
            // 否则读取剪贴板（手动快捷键触发）
            if (content) {
                capturedContent = content;
            }
            else {
                // 延迟等待剪贴板更新完成（增加延迟确保 Ctrl+C 完成）
                await new Promise(resolve => setTimeout(resolve, 200));
                capturedContent = electron_1.clipboard.readText();
            }
            // 更新 ClipboardMonitor 的 lastContent，避免重复捕获同样的内容
            this.clipboardMonitor.updateLastContent(capturedContent);
        }
        else if (source === 'browser') {
            // Will be handled by browser extension via IPC
            capturedContent = await this.waitForBrowserContent();
        }
        else {
            // Manual - content should be passed as argument
            if (!content) {
                this.windowManager.showMainWindow();
                return;
            }
            capturedContent = content;
        }
        if (!capturedContent || capturedContent.trim().length === 0) {
            electron_log_1.default.info('Content is empty, skipping capture');
            // 即使内容为空，也更新 lastContent 避免重复检测
            this.clipboardMonitor.markContentAsSeen();
            return;
        }
        this.trayManager.updateStatus('capturing');
        electron_log_1.default.info(`Captured content (${capturedContent.length} chars): ${capturedContent.substring(0, 100)}...`);
        // Analyze conversation
        electron_log_1.default.info('Starting analyze...');
        const analysis = this.analyzer.analyze(capturedContent);
        electron_log_1.default.info(`Analysis complete: type=${analysis.type}, valuable=${analysis.isValuable}, confidence=${analysis.confidence}`);
        if (!analysis.isValuable) {
            electron_log_1.default.info('Conversation not valuable, skipping');
            // 标记为已处理，避免下次重复检测
            this.clipboardMonitor.markContentAsSeen();
            this.trayManager.updateStatus('idle');
            return;
        }
        electron_log_1.default.info('Updating status to analyzing...');
        this.trayManager.updateStatus('analyzing');
        console.log('DEBUG: After updateStatus, about to generate note');
        electron_log_1.default.info('About to generate note...');
        // Generate note
        let note;
        try {
            electron_log_1.default.info('Calling noteGenerator.generate...');
            note = await this.noteGenerator.generate(analysis);
            electron_log_1.default.info(`Note generated: ${note.title}`);
        }
        catch (error) {
            electron_log_1.default.error('Error generating note:', error);
            this.trayManager.updateStatus('idle');
            return;
        }
        electron_log_1.default.info('Checking for duplicates...');
        // Check for duplicates
        let duplicates = [];
        try {
            duplicates = await this.knowledgeIndexer.findSimilar(note);
            electron_log_1.default.info(`Duplicate check: ${duplicates.length} similar notes found`);
        }
        catch (error) {
            electron_log_1.default.error('Error checking duplicates:', error);
        }
        if (duplicates.length > 0) {
            const bestMatch = duplicates[0];
            if (bestMatch.similarity && bestMatch.similarity > 0.85) {
                // Auto merge
                await this.noteGenerator.mergeNotes(bestMatch.id, note);
                this.showNotification('知识已自动合并', `已合并相似笔记`);
            }
            else {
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
        electron_log_1.default.info('Starting note save process...');
        try {
            electron_log_1.default.info(`Vault path: ${this.configManager.get('obsidian.vaultPath', 'NOT SET')}`);
            const savedPath = await this.noteGenerator.saveNote(note);
            electron_log_1.default.info(`Note saved to: ${savedPath}`);
            await this.knowledgeIndexer.indexNote(note, savedPath);
            electron_log_1.default.info('Note indexed successfully');
            this.trayManager.updateStatus('saved');
            this.showNotification('知识已保存', note.title);
        }
        catch (error) {
            electron_log_1.default.error('Error saving note:', error);
            this.trayManager.updateStatus('idle');
            this.showNotification('保存失败', String(error));
        }
        // Reset status after delay
        setTimeout(() => {
            this.trayManager.updateStatus('idle');
        }, 3000);
    }
    waitForBrowserContent() {
        return new Promise((resolve) => {
            electron_1.ipcMain.once('browser-content', (_event, content) => {
                resolve(content);
            });
        });
    }
    showNotification(title, body) {
        if (electron_1.Notification.isSupported()) {
            new electron_1.Notification({ title, body }).show();
        }
    }
    async shutdown() {
        electron_log_1.default.info('Application shutting down...');
        this.isQuitting = true;
        this.clipboardMonitor.stop();
        this.shortcutManager.unregisterAll();
        this.trayManager.destroy();
        await this.windowManager.destroyAll();
        electron_log_1.default.info('Application shutdown complete');
    }
}
// Application entry point
const application = new Application();
electron_1.app.whenReady().then(async () => {
    await application.initialize();
});
electron_1.app.on('window-all-closed', () => {
    // On macOS it's common to keep the app running
    if (process.platform !== 'darwin') {
        electron_1.app.quit();
    }
});
electron_1.app.on('activate', () => {
    if (electron_1.BrowserWindow.getAllWindows().length === 0) {
        application.initialize();
    }
});
electron_1.app.on('before-quit', () => {
    application.shutdown();
});
// IPC handlers
electron_1.ipcMain.handle('capture-manual', async (_event, content) => {
    electron_log_1.default.info(`IPC capture-manual received content: ${content ? content.substring(0, 50) + '...' : 'EMPTY'}`);
    await application.captureConversation('manual', content);
});
electron_1.ipcMain.handle('get-config', async () => {
    return application['configManager'].getAll();
});
electron_1.ipcMain.handle('set-config', async (_event, key, value) => {
    application['configManager'].set(key, value);
});
electron_1.ipcMain.handle('select-folder', async () => {
    const result = await electron_1.dialog.showOpenDialog({
        properties: ['openDirectory'],
        title: '选择 Obsidian Vault 文件夹',
    });
    if (result.canceled || result.filePaths.length === 0) {
        return null;
    }
    return result.filePaths[0];
});
electron_1.ipcMain.handle('get-knowledge-base', async () => {
    return application['knowledgeIndexer'].getAllNotes();
});
electron_1.ipcMain.handle('search-notes', async (_event, query) => {
    return application['knowledgeIndexer'].search(query);
});
electron_1.ipcMain.handle('get-analysis-queue', async () => {
    return application['knowledgeIndexer'].getPendingAnalysis();
});
electron_1.ipcMain.handle('confirm-low-confidence', async (_event, noteId) => {
    // Remove from pending queue - note was already saved during initial analysis
    await application['knowledgeIndexer'].removePending(noteId);
});
electron_1.ipcMain.handle('discard-low-confidence', async (_event, noteId) => {
    await application['knowledgeIndexer'].removePending(noteId);
});
