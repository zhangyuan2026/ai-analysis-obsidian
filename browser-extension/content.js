// Content script for Claude.ai - extracts conversation for knowledge capture

(function() {
  'use strict';

  // Listen for messages from background
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'TRIGGER_CAPTURE') {
      captureAndSend();
      sendResponse({ success: true });
    }
    return true;
  });

  // Add save button to Claude interface
  function initUI() {
    // Find the chat input area or send button
    const sendButton = document.querySelector('[data-testid="send-button"]');

    if (sendButton && !document.getElementById('knowledge-capture-btn')) {
      const captureBtn = document.createElement('button');
      captureBtn.id = 'knowledge-capture-btn';
      captureBtn.className = 'knowledge-capture-btn';
      captureBtn.innerHTML = '📝';
      captureBtn.title = '保存到知识库';
      captureBtn.onclick = (e) => {
        e.preventDefault();
        captureAndSend();
      };

      // Insert near the send button
      sendButton.parentElement.appendChild(captureBtn);
    }
  }

  // Extract conversation from the page
  function extractConversation() {
    const conversation = {
      messages: [],
      timestamp: new Date().toISOString(),
      url: window.location.href,
    };

    // Find all message containers
    // Claude.ai uses various selectors that may change, so we try multiple
    const selectors = [
      '[data-testid="conversation-message"]',
      '.message-content',
      '[class*="message"]',
      '[class*="Message"]',
    ];

    let messageContainers = [];

    for (const selector of selectors) {
      messageContainers = document.querySelectorAll(selector);
      if (messageContainers.length > 0) break;
    }

    if (messageContainers.length === 0) {
      console.log('No message containers found');
      return null;
    }

    messageContainers.forEach((container) => {
      // Try to identify if this is user or AI message
      const isUser = container.closest('[data-testid="user-message"]') !== null ||
                     container.querySelector('[class*="user"]') !== null;

      // Extract text content
      const textElements = container.querySelectorAll('p, div[role="paragraph"]');
      const text = Array.from(textElements)
        .map(el => el.textContent)
        .join('\n')
        .trim();

      // Extract code blocks
      const codeBlocks = Array.from(container.querySelectorAll('pre code, code'))
        .map(el => el.textContent)
        .filter(code => code.length > 10);

      if (text || codeBlocks.length > 0) {
        conversation.messages.push({
          role: isUser ? 'user' : 'assistant',
          content: text,
          codeBlocks: codeBlocks,
        });
      }
    });

    return conversation;
  }

  // Format conversation for capture
  function formatForCapture() {
    const conv = extractConversation();
    if (!conv || conv.messages.length === 0) {
      return null;
    }

    // Format as conversation text
    let formatted = '';

    conv.messages.forEach((msg) => {
      const role = msg.role === 'user' ? '用户' : 'AI';
      formatted += `${role}：${msg.content}\n\n`;
      if (msg.codeBlocks && msg.codeBlocks.length > 0) {
        formatted += '```\n' + msg.codeBlocks.join('\n\n') + '\n```\n\n';
      }
    });

    return formatted;
  }

  // Capture conversation and send to background
  function captureAndSend() {
    const content = formatForCapture();

    if (!content) {
      alert('无法提取对话内容，请确保在 Claude.ai 页面上');
      return;
    }

    // Send to background
    chrome.runtime.sendMessage({
      type: 'CAPTURE_CONVERSATION',
      payload: {
        content: content,
        title: document.title,
        url: window.location.href,
      },
    }, (response) => {
      if (response && response.success) {
        showNotification('对话已捕获！');
      } else {
        showNotification('捕获失败，请重试', 'error');
      }
    });
  }

  // Show in-page notification
  function showNotification(message, type = 'success') {
    const existing = document.getElementById('knowledge-notification');
    if (existing) existing.remove();

    const notification = document.createElement('div');
    notification.id = 'knowledge-notification';
    notification.className = `knowledge-notification ${type}`;
    notification.textContent = message;

    document.body.appendChild(notification);

    setTimeout(() => {
      notification.classList.add('fade-out');
      setTimeout(() => notification.remove(), 500);
    }, 2000);
  }

  // Initialize when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      setTimeout(initUI, 1000); // Delay to ensure page is loaded
    });
  } else {
    setTimeout(initUI, 1000);
  }

  // Re-initialize on navigation (SPA)
  let lastUrl = location.href;
  new MutationObserver(() => {
    const url = location.href;
    if (url !== lastUrl) {
      lastUrl = url;
      setTimeout(initUI, 1000);
    }
  }).observe(document.body, { childList: true, subtree: true });

})();
