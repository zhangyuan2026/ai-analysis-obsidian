// Background service worker for AI Knowledge Capture extension

// Listen for messages from content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'CAPTURE_CONVERSATION') {
    console.log('Capturing conversation:', message.payload);

    // Forward to main Electron app via native messaging
    // In production, this would connect to the desktop app
    // For now, we'll store in chrome.storage as a fallback
    chrome.storage.local.get(['pendingCaptures'], (result) => {
      const captures = result.pendingCaptures || [];
      captures.push({
        ...message.payload,
        timestamp: Date.now(),
      });
      chrome.storage.local.set({ pendingCaptures: captures });
      sendResponse({ success: true });
    });

    return true; // Keep channel open for async response
  }

  if (message.type === 'GET_STATUS') {
    chrome.storage.local.get(['lastCapture'], (result) => {
      sendResponse({ status: 'idle', lastCapture: result.lastCapture });
    });
    return true;
  }
});

// Listen for extension icon click
chrome.action.onClicked.addListener((tab) => {
  // This will trigger the content script's capture function
  chrome.tabs.sendMessage(tab.id, { type: 'TRIGGER_CAPTURE' });
});

// Handle native messaging (for desktop app communication)
// In production, this would use chrome.runtime.connectNative
