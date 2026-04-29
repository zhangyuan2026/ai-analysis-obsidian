import { clipboard } from 'electron';
import log from 'electron-log';

export interface CapturedConversation {
  userMessage: string;
  aiMessage: string;
  timestamp: Date;
  codeBlocks: string[];
  contextMessages: Array<{ role: 'user' | 'ai'; content: string }>;
}

export class ClipboardMonitor {
  private intervalId: NodeJS.Timeout | null = null;
  private lastContent: string = '';
  private onCapture: (content: string) => void;
  private isRunning = false;
  private pendingContent: string | null = null;

  constructor(onCapture: (content: string) => void) {
    this.onCapture = onCapture;
  }

  // 提供公共方法让 captureConversation 更新 lastContent
  updateLastContent(content: string): void {
    this.lastContent = content;
    // 清除 pendingContent，保持状态同步
    this.pendingContent = null;
  }

  // 获取当前监控的内容（用于对比）
  getLastContent(): string {
    return this.lastContent;
  }

  start(intervalMs: number = 10000): void {
    if (this.isRunning) {
      log.warn('Clipboard monitor already running');
      return;
    }

    this.lastContent = clipboard.readText();
    this.isRunning = true;

    this.intervalId = setInterval(() => {
      this.checkClipboard();
    }, intervalMs);

    log.info(`Clipboard monitor started with interval: ${intervalMs}ms`);
  }

  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.isRunning = false;
    log.info('Clipboard monitor stopped');
  }

  private checkClipboard(): void {
    try {
      const currentContent = clipboard.readText();

      if (currentContent && currentContent !== this.lastContent) {
        // 先检查是否像对话，再决定是否更新 lastContent
        if (this.looksLikeConversation(currentContent)) {
          log.info('New conversation detected in clipboard');
          this.pendingContent = currentContent;
          this.onCapture(currentContent);
        }
        // 只有内容被实际处理后才更新 lastContent
        // 如果不是对话内容，pendingContent 为 null，不更新 lastContent
        // 这样下次同样的内容还会被检测
      }
    } catch (error) {
      log.error('Error checking clipboard:', error);
    }
  }

  // 在 captureConversation 成功完成后调用，确保 lastContent 同步
  markContentAsProcessed(): void {
    if (this.pendingContent) {
      this.lastContent = this.pendingContent;
      this.pendingContent = null;
      log.info('Clipboard lastContent synchronized');
    }
  }

  // 即使内容不像对话，也标记为已处理，避免重复检测同样的内容
  markContentAsSeen(): void {
    if (this.pendingContent) {
      this.lastContent = this.pendingContent;
      this.pendingContent = null;
    }
  }

  private looksLikeConversation(content: string): boolean {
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

  parseConversation(content: string): CapturedConversation | null {
    // Try to extract user and AI messages
    const lines = content.split('\n');

    let userMessage = '';
    let aiMessage = '';
    const codeBlocks: string[] = [];
    const contextMessages: Array<{ role: 'user' | 'ai'; content: string }> = [];

    let currentSection: 'user' | 'ai' | 'code' | null = null;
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
      } else if (/^(ai|assistant|claude|回答|答案)[:：]/i.test(line)) {
        if (currentSection === 'ai' && aiMessage) {
          contextMessages.push({ role: 'ai', content: aiMessage });
        }
        if (currentSection === 'user' && userMessage) {
          contextMessages.push({ role: 'user', content: userMessage });
        }
        currentSection = 'ai';
        aiMessage = line.replace(/^(ai|assistant|claude|回答|答案)[:：]/i, '').trim();
        userMessage = '';
      } else if (line.startsWith('```')) {
        if (currentSection === 'code') {
          codeBlocks.push(codeBuffer.trim());
          codeBuffer = '';
          currentSection = 'ai'; // Code blocks typically end AI responses
        } else {
          if (currentSection === 'ai' && aiMessage) {
            codeBlocks.push(aiMessage.split('```')[1] || ''); // Capture inline code
          }
          currentSection = 'code';
        }
      } else if (currentSection === 'user') {
        userMessage += '\n' + line;
      } else if (currentSection === 'ai') {
        aiMessage += '\n' + line;
      } else if (currentSection === 'code') {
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
