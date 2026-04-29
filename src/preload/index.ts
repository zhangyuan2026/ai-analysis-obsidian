import { contextBridge, ipcRenderer } from 'electron';

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Configuration
  getConfig: () => ipcRenderer.invoke('get-config'),
  setConfig: (key: string, value: unknown) => ipcRenderer.invoke('set-config', key, value),
  selectFolder: () => ipcRenderer.invoke('select-folder'),

  // Capture
  captureManual: (content: string) => ipcRenderer.invoke('capture-manual', content),

  // Knowledge base
  getKnowledgeBase: () => ipcRenderer.invoke('get-knowledge-base'),
  searchNotes: (query: string) => ipcRenderer.invoke('search-notes', query),

  // Analysis queue
  getAnalysisQueue: () => ipcRenderer.invoke('get-analysis-queue'),
  confirmLowConfidence: (noteId: string) => ipcRenderer.invoke('confirm-low-confidence', noteId),
  discardLowConfidence: (noteId: string) => ipcRenderer.invoke('discard-low-confidence', noteId),

  // Browser extension
  onBrowserContent: (callback: (content: string) => void) => {
    ipcRenderer.on('browser-content', (_event, content) => callback(content));
  },

  // Events from main process
  onTrayClick: (callback: () => void) => {
    ipcRenderer.on('tray-click', () => callback());
  },
  onTriggerCapture: (callback: () => void) => {
    ipcRenderer.on('trigger-capture', () => callback());
  },
  onOpenSettings: (callback: () => void) => {
    ipcRenderer.on('open-settings', () => callback());
  },
});

// Type declarations for the exposed API
declare global {
  interface Window {
    electronAPI: {
      getConfig: () => Promise<unknown>;
      setConfig: (key: string, value: unknown) => Promise<void>;
      selectFolder: () => Promise<string | null>;
      captureManual: (content: string) => Promise<void>;
      getKnowledgeBase: () => Promise<unknown[]>;
      searchNotes: (query: string) => Promise<unknown[]>;
      getAnalysisQueue: () => Promise<unknown[]>;
      confirmLowConfidence: (noteId: string) => Promise<void>;
      discardLowConfidence: (noteId: string) => Promise<void>;
      onBrowserContent: (callback: (content: string) => void) => void;
      onTrayClick: (callback: () => void) => void;
      onTriggerCapture: (callback: () => void) => void;
      onOpenSettings: (callback: () => void) => void;
    };
  }
}
