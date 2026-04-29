import React, { useState } from 'react';

interface CaptureTabProps {
  onCapture: (content: string) => void;
  status: 'idle' | 'capturing' | 'analyzing' | 'saved';
}

const CaptureTab: React.FC<CaptureTabProps> = ({ onCapture, status }) => {
  const [manualContent, setManualContent] = useState('');

  const handlePasteAndCapture = async () => {
    try {
      const text = await navigator.clipboard.readText();
      setManualContent(text);
    } catch (error) {
      console.error('Failed to read clipboard:', error);
    }
  };

  const handleManualCapture = () => {
    if (manualContent.trim()) {
      onCapture(manualContent);
    }
  };

  return (
    <div>
      <div className="section-header">
        <h2 className="section-title">对话捕获</h2>
        <button className="btn btn-primary" onClick={onCapture} disabled={status !== 'idle'}>
          {status === 'idle' ? '立即捕获' : status === 'capturing' ? '捕获中...' : '处理中...'}
        </button>
      </div>

      <div className="card">
        <div className="card-header">
          <span className="card-title">手动粘贴对话</span>
          <button className="btn btn-secondary" onClick={handlePasteAndCapture}>
            粘贴
          </button>
        </div>
        <textarea
          className="form-textarea"
          placeholder="在此粘贴对话内容，或直接使用 Ctrl+Shift+S 全局快捷键捕获剪贴板内容..."
          value={manualContent}
          onChange={(e) => setManualContent(e.target.value)}
        />
        <div style={{ marginTop: '12px', display: 'flex', gap: '12px' }}>
          <button
            className="btn btn-primary"
            onClick={handleManualCapture}
            disabled={!manualContent.trim() || status !== 'idle'}
          >
            分析并保存
          </button>
          <button className="btn btn-secondary" onClick={() => setManualContent('')}>
            清空
          </button>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <span className="card-title">捕获说明</span>
        </div>
        <div style={{ color: 'var(--text-secondary)', lineHeight: 1.8 }}>
          <p style={{ marginBottom: '12px' }}>
            <strong>方式一：快捷键捕获</strong><br />
            按 <code style={{ background: 'var(--bg-tertiary)', padding: '2px 6px', borderRadius: '3px' }}>Ctrl+Shift+S</code> 自动捕获剪贴板内容
          </p>
          <p style={{ marginBottom: '12px' }}>
            <strong>方式二：自动监听</strong><br />
            在设置中开启「自动捕获」后，软件会自动检测剪贴板中的对话内容
          </p>
          <p>
            <strong>方式三：手动粘贴</strong><br />
            在上方文本框粘贴对话内容，点击「分析并保存」
          </p>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <span className="card-title">支持的对话格式</span>
        </div>
        <div style={{ color: 'var(--text-secondary)' }}>
          <ul style={{ paddingLeft: '20px' }}>
            <li>用户/AI 对话格式（带标签）</li>
            <li>纯文本对话（自动识别用户问题和AI回答）</li>
            <li>包含代码块的对话</li>
            <li>多轮对话上下文</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default CaptureTab;
