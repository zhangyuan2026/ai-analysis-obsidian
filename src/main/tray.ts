import { Tray, Menu, nativeImage, app, ipcMain, NativeImage } from 'electron';
import log from 'electron-log';

type TrayStatus = 'idle' | 'capturing' | 'analyzing' | 'saved';

interface TrayCallbacks {
  onClick: () => void;
  onRightClick: () => void;
  onTriggerCapture: () => void;
  onOpenSettings: () => void;
  onQuit: () => void;
}

export class TrayManager {
  private tray: Tray | null = null;
  private callbacks: TrayCallbacks;
  private status: TrayStatus = 'idle';

  constructor(callbacks: TrayCallbacks) {
    this.callbacks = callbacks;
  }

  create(): void {
    // Create a simple colored icon based on status
    const icon = this.createIcon(this.status);
    this.tray = new Tray(icon);
    this.tray.setToolTip('AI知识沉淀工具');

    this.tray.on('click', () => {
      this.callbacks.onClick();
    });

    this.tray.on('right-click', () => {
      this.callbacks.onRightClick();
    });

    log.info('Tray created');
  }

  private createIcon(status: TrayStatus): NativeImage {
    // Create a 16x16 icon with different colors for different statuses
    const colors: Record<TrayStatus, string> = {
      idle: '#4CAF50',      // Green
      capturing: '#FFC107', // Yellow
      analyzing: '#2196F3', // Blue
      saved: '#00BCD4',     // Cyan
    };

    // Create a simple SVG-like data URL
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">
        <circle cx="8" cy="8" r="7" fill="${colors[status]}" stroke="#333" stroke-width="1"/>
        <text x="8" y="12" font-size="10" text-anchor="middle" fill="white">A</text>
      </svg>
    `;

    const base64 = Buffer.from(svg).toString('base64');
    return nativeImage.createFromDataURL(`data:image/svg+xml;base64,${base64}`);
  }

  updateStatus(status: TrayStatus): void {
    this.status = status;
    if (this.tray) {
      this.tray.setImage(this.createIcon(status));
      const tooltips: Record<TrayStatus, string> = {
        idle: 'AI知识沉淀工具 - 待机中',
        capturing: 'AI知识沉淀工具 - 捕获中...',
        analyzing: 'AI知识沉淀工具 - 分析中...',
        saved: 'AI知识沉淀工具 - 已保存',
      };
      this.tray.setToolTip(tooltips[status]);
    }
    log.info(`Tray status updated: ${status}`);
  }

  showContextMenu(): void {
    if (!this.tray) return;

    const contextMenu = Menu.buildFromTemplate([
      {
        label: '打开主窗口',
        click: () => this.callbacks.onClick(),
      },
      { type: 'separator' },
      {
        label: '立即捕获',
        click: () => this.callbacks.onTriggerCapture(),
      },
      {
        label: '设置',
        click: () => this.callbacks.onOpenSettings(),
      },
      { type: 'separator' },
      {
        label: '退出',
        click: () => this.callbacks.onQuit(),
      },
    ]);

    this.tray.setContextMenu(contextMenu);
  }

  destroy(): void {
    this.tray?.destroy();
    this.tray = null;
    log.info('Tray destroyed');
  }
}
