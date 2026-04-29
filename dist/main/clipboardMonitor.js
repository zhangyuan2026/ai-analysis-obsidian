"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ClipboardMonitor = void 0;
const electron_1 = require("electron");
const electron_log_1 = __importDefault(require("electron-log"));
class ClipboardMonitor {
    intervalId = null;
    lastContent = '';
    onCapture;
    isRunning = false;
    pendingContent = null;
    constructor(onCapture) {
        this.onCapture = onCapture;
    }
    // 提供公共方法让 captureConversation 更新 lastContent
    updateLastContent(content) {
        this.lastContent = content;
        // 清除 pendingContent，保持状态同步
        this.pendingContent = null;
    }
    // 获取当前监控的内容（用于对比）
    getLastContent() {
        return this.lastContent;
    }
    start(intervalMs = 10000) {
        if (this.isRunning) {
            electron_log_1.default.warn('Clipboard monitor already running');
            return;
        }
        this.lastContent = electron_1.clipboard.readText();
        this.isRunning = true;
        this.intervalId = setInterval(() => {
            this.checkClipboard();
        }, intervalMs);
        electron_log_1.default.info(`Clipboard monitor started with interval: ${intervalMs}ms`);
    }
    stop() {
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }
        this.isRunning = false;
        electron_log_1.default.info('Clipboard monitor stopped');
    }
    checkClipboard() {
        try {
            const currentContent = electron_1.clipboard.readText();
            if (currentContent && currentContent !== this.lastContent) {
                // 先检查是否像对话，再决定是否更新 lastContent
                if (this.looksLikeConversation(currentContent)) {
                    electron_log_1.default.info('New conversation detected in clipboard');
                    this.pendingContent = currentContent;
                    this.onCapture(currentContent);
                }
                // 只有内容被实际处理后才更新 lastContent
                // 如果不是对话内容，pendingContent 为 null，不更新 lastContent
                // 这样下次同样的内容还会被检测
            }
        }
        catch (error) {
            electron_log_1.default.error('Error checking clipboard:', error);
        }
    }
    // 在 captureConversation 成功完成后调用，确保 lastContent 同步
    markContentAsProcessed() {
        if (this.pendingContent) {
            this.lastContent = this.pendingContent;
            this.pendingContent = null;
            electron_log_1.default.info('Clipboard lastContent synchronized');
        }
    }
    // 即使内容不像对话，也标记为已处理，避免重复检测同样的内容
    markContentAsSeen() {
        if (this.pendingContent) {
            this.lastContent = this.pendingContent;
            this.pendingContent = null;
        }
    }
    looksLikeConversation(content) {
        // 如果内容超过100字符，认为是有价值的文本
        if (content.length > 100) {
            return true;
        }
        // Check for common conversation patterns
        const patterns = [
            /用户[:：]/i,
            /user[:：]/i,
            /human[:：]/i,
            /你[:：]/,
            /我[:：]/,
            /ai[:：]/i,
            /assistant[:：]/i,
            /claude[:：]/i,
            /回答[:：]/,
            /答案[:：]/,
            /solution[:：]/i,
            /solution/i,
            /here'?s (the |a )?solution/i,
            /here'?s (what |how)/i,
        ];
        return patterns.some(pattern => pattern.test(content));
    }
    parseConversation(content) {
        // Try to extract user and AI messages
        const lines = content.split('\n');
        let userMessage = '';
        let aiMessage = '';
        const codeBlocks = [];
        const contextMessages = [];
        let currentSection = null;
        let codeBuffer = '';
        for (const line of lines) {
            // Detect section changes
            if (/^(user|用户|human)[:：]/i.test(line)) {
                if (currentSection === 'ai' && aiMessage) {
                    contextMessages.push({ role: 'ai', content: aiMessage });
                }
                if (currentSection === 'user' && userMessage) {
                    contextMessages.push({ role: 'user', content: userMessage });
                }
                currentSection = 'user';
                userMessage = line.replace(/^(user|用户|human)[:：]/i, '').trim();
                aiMessage = '';
            }
            else if (/^(ai|assistant|claude|回答|答案)[:：]/i.test(line)) {
                if (currentSection === 'ai' && aiMessage) {
                    contextMessages.push({ role: 'ai', content: aiMessage });
                }
                if (currentSection === 'user' && userMessage) {
                    contextMessages.push({ role: 'user', content: userMessage });
                }
                currentSection = 'ai';
                aiMessage = line.replace(/^(ai|assistant|claude|回答|答案)[:：]/i, '').trim();
                userMessage = '';
            }
            else if (line.startsWith('```')) {
                if (currentSection === 'code') {
                    codeBlocks.push(codeBuffer.trim());
                    codeBuffer = '';
                    currentSection = 'ai'; // Code blocks typically end AI responses
                }
                else {
                    if (currentSection === 'ai' && aiMessage) {
                        codeBlocks.push(aiMessage.split('```')[1] || ''); // Capture inline code
                    }
                    currentSection = 'code';
                }
            }
            else if (currentSection === 'user') {
                userMessage += '\n' + line;
            }
            else if (currentSection === 'ai') {
                aiMessage += '\n' + line;
            }
            else if (currentSection === 'code') {
                codeBuffer += '\n' + line;
            }
        }
        if (!userMessage && !aiMessage) {
            return null;
        }
        // Keep only last 3 context messages
        const recentContext = contextMessages.slice(-6);
        return {
            userMessage: userMessage.trim(),
            aiMessage: aiMessage.trim(),
            timestamp: new Date(),
            codeBlocks: codeBlocks.filter(c => c.length > 0),
            contextMessages: recentContext,
        };
    }
}
exports.ClipboardMonitor = ClipboardMonitor;
