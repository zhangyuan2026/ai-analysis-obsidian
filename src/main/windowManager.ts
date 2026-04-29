import { BrowserWindow, screen, app } from 'electron';
import path from 'path';
import log from 'electron-log';

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

export class WindowManager {
  private mainWindow: BrowserWindow | null = null;
  private floatingBall: BrowserWindow | null = null;
  private duplicateDialog: BrowserWindow | null = null;

  async createMainWindow(): Promise<BrowserWindow> {
    const { width, height } = screen.getPrimaryDisplay().workAreaSize;

    this.mainWindow = new BrowserWindow({
      width: 900,
      height: 700,
      x: Math.floor((width - 900) / 2),
      y: Math.floor((height - 700) / 2),
      show: true,  // Changed to true for debugging
      frame: true,
      title: 'AI知识沉淀工具',
      webPreferences: {
        preload: path.join(__dirname, '../preload/index.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
      },
    });

    if (isDev) {
      await this.mainWindow.loadURL('http://localhost:5173');
      this.mainWindow.webContents.openDevTools();
    } else {
      await this.mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
    }

    this.mainWindow.on('close', (event) => {
      event.preventDefault();
      this.mainWindow?.hide();
    });

    log.info('Main window created');
    return this.mainWindow;
  }

  showMainWindow(): void {
    if (this.mainWindow) {
      this.mainWindow.show();
      this.mainWindow.focus();
    }
  }

  hideMainWindow(): void {
    this.mainWindow?.hide();
  }

  isMainWindowVisible(): boolean {
    return this.mainWindow?.isVisible() ?? false;
  }

  async showDuplicateDialog(newNote: unknown, duplicate: unknown): Promise<void> {
    if (this.duplicateDialog) {
      this.duplicateDialog.focus();
      return;
    }

    this.duplicateDialog = new BrowserWindow({
      width: 500,
      height: 400,
      parent: this.mainWindow ?? undefined,
      modal: true,
      show: true,
      frame: true,
      resizable: false,
      webPreferences: {
        preload: path.join(__dirname, '../preload/index.js'),
        contextIsolation: true,
        nodeIntegration: false,
      },
    });

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <title>发现重复笔记</title>
        <style>
          body { font-family: system-ui; padding: 20px; background: #1e1e1e; color: #fff; }
          h2 { margin-top: 0; }
          .similarity { color: #f0ad4e; font-size: 24px; margin: 20px 0; }
          .buttons { display: flex; gap: 10px; margin-top: 20px; }
          button { padding: 10px 20px; border: none; border-radius: 4px; cursor: pointer; }
          .merge { background: #28a745; color: white; }
          .skip { background: #6c757d; color: white; }
          .new { background: #007bff; color: white; }
        </style>
      </head>
      <body>
        <h2>发现相似笔记</h2>
        <div class="similarity">相似度: ${(duplicate as { similarity: number }).similarity * 100}%</div>
        <p>检测到已有相似笔记，是否合并或保留两者？</p>
        <div class="buttons">
          <button class="merge" onclick="handleMerge()">合并</button>
          <button class="skip" onclick="handleSkip()">跳过</button>
          <button class="new" onclick="handleNew()">保存新笔记</button>
        </div>
        <script>
          function handleMerge() { window.close(); }
          function handleSkip() { window.close(); }
          function handleNew() { window.close(); }
        </script>
      </body>
      </html>
    `;

    this.duplicateDialog.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);

    this.duplicateDialog.on('closed', () => {
      this.duplicateDialog = null;
    });
  }

  async destroyAll(): Promise<void> {
    this.mainWindow?.destroy();
    this.floatingBall?.destroy();
    this.duplicateDialog?.destroy();
  }
}
