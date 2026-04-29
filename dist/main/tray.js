"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TrayManager = void 0;
const electron_1 = require("electron");
const electron_log_1 = __importDefault(require("electron-log"));
class TrayManager {
    tray = null;
    callbacks;
    status = 'idle';
    constructor(callbacks) {
        this.callbacks = callbacks;
    }
    create() {
        // Create a simple colored icon based on status
        const icon = this.createIcon(this.status);
        this.tray = new electron_1.Tray(icon);
        this.tray.setToolTip('AI知识沉淀工具');
        this.tray.on('click', () => {
            this.callbacks.onClick();
        });
        this.tray.on('right-click', () => {
            this.callbacks.onRightClick();
        });
        electron_log_1.default.info('Tray created');
    }
    createIcon(status) {
        // Create a 16x16 icon with different colors for different statuses
        const colors = {
            idle: '#4CAF50', // Green
            capturing: '#FFC107', // Yellow
            analyzing: '#2196F3', // Blue
            saved: '#00BCD4', // Cyan
        };
        // Create a simple SVG-like data URL
        const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">
        <circle cx="8" cy="8" r="7" fill="${colors[status]}" stroke="#333" stroke-width="1"/>
        <text x="8" y="12" font-size="10" text-anchor="middle" fill="white">A</text>
      </svg>
    `;
        const base64 = Buffer.from(svg).toString('base64');
        return electron_1.nativeImage.createFromDataURL(`data:image/svg+xml;base64,${base64}`);
    }
    updateStatus(status) {
        this.status = status;
        if (this.tray) {
            this.tray.setImage(this.createIcon(status));
            const tooltips = {
                idle: 'AI知识沉淀工具 - 待机中',
                capturing: 'AI知识沉淀工具 - 捕获中...',
                analyzing: 'AI知识沉淀工具 - 分析中...',
                saved: 'AI知识沉淀工具 - 已保存',
            };
            this.tray.setToolTip(tooltips[status]);
        }
        electron_log_1.default.info(`Tray status updated: ${status}`);
    }
    showContextMenu() {
        if (!this.tray)
            return;
        const contextMenu = electron_1.Menu.buildFromTemplate([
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
    destroy() {
        this.tray?.destroy();
        this.tray = null;
        electron_log_1.default.info('Tray destroyed');
    }
}
exports.TrayManager = TrayManager;
