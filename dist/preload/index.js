"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
electron_1.contextBridge.exposeInMainWorld('electronAPI', {
    // Configuration
    getConfig: () => electron_1.ipcRenderer.invoke('get-config'),
    setConfig: (key, value) => electron_1.ipcRenderer.invoke('set-config', key, value),
    selectFolder: () => electron_1.ipcRenderer.invoke('select-folder'),
    // Capture
    captureManual: (content) => electron_1.ipcRenderer.invoke('capture-manual', content),
    // Knowledge base
    getKnowledgeBase: () => electron_1.ipcRenderer.invoke('get-knowledge-base'),
    searchNotes: (query) => electron_1.ipcRenderer.invoke('search-notes', query),
    // Analysis queue
    getAnalysisQueue: () => electron_1.ipcRenderer.invoke('get-analysis-queue'),
    confirmLowConfidence: (noteId) => electron_1.ipcRenderer.invoke('confirm-low-confidence', noteId),
    discardLowConfidence: (noteId) => electron_1.ipcRenderer.invoke('discard-low-confidence', noteId),
    // Browser extension
    onBrowserContent: (callback) => {
        electron_1.ipcRenderer.on('browser-content', (_event, content) => callback(content));
    },
    // Events from main process
    onTrayClick: (callback) => {
        electron_1.ipcRenderer.on('tray-click', () => callback());
    },
    onTriggerCapture: (callback) => {
        electron_1.ipcRenderer.on('trigger-capture', () => callback());
    },
    onOpenSettings: (callback) => {
        electron_1.ipcRenderer.on('open-settings', () => callback());
    },
});
