import React from 'react';

interface AppConfig {
  obsidian: {
    vaultPath: string;
    storageDir: string;
  };
  ai: {
    provider: string;
    apiKey: string;
    model: string;
    customPrompt: string;
  };
  capture: {
    mode: string;
    autoEnabled: boolean;
    autoInterval: number;
    captureDepth: number;
    triggerShortcut: string;
  };
  behavior: {
    autoSave: boolean;
    lowConfidenceHandling: string;
    notifyOnSave: boolean;
    startMinimized: boolean;
    launchAtStartup: boolean;
  };
}

interface SettingsTabProps {
  config: AppConfig | null;
  onConfigChange: (key: string, value: unknown) => void;
}

const SettingsTab: React.FC<SettingsTabProps> = ({ config, onConfigChange }) => {
  if (!config) {
    return <div className="empty-state">加载配置中...</div>;
  }

  const handlePathSelect = async () => {
    const path = await window.electronAPI?.selectFolder();
    if (path) {
      onConfigChange('obsidian.vaultPath', path);
    }
  };

  return (
    <div>
      <div className="section-header">
        <h2 className="section-title">设置</h2>
      </div>

      {/* Obsidian Settings */}
      <div className="settings-section">
        <h3 className="settings-section-title">Obsidian 配置</h3>

        <div className="form-group">
          <label className="form-label">Vault 路径</label>
          <div style={{ display: 'flex', gap: '12px' }}>
            <input
              type="text"
              className="form-input"
              value={config.obsidian.vaultPath}
              onChange={(e) => onConfigChange('obsidian.vaultPath', e.target.value)}
              placeholder="例如: C:\Users\Name\Documents\Obsidian\我的知识库"
            />
            <button className="btn btn-secondary" onClick={handlePathSelect}>
              浏览
            </button>
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">存储目录</label>
          <input
            type="text"
            className="form-input"
            value={config.obsidian.storageDir}
            onChange={(e) => onConfigChange('obsidian.storageDir', e.target.value)}
            placeholder="AI对话知识库"
          />
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            相对于 Vault 路径的存储目录
          </div>
        </div>
      </div>

      {/* AI Settings */}
      <div className="settings-section">
        <h3 className="settings-section-title">AI 服务配置</h3>

        <div className="form-group">
          <label className="form-label">AI 提供商</label>
          <select
            className="form-select"
            value={config.ai.provider}
            onChange={(e) => onConfigChange('ai.provider', e.target.value)}
          >
            <option value="none">不使用（仅规则引擎）</option>
            <option value="openai">OpenAI</option>
            <option value="anthropic">Anthropic (Claude)</option>
            <option value="ollama">Ollama (本地模型)</option>
          </select>
        </div>

        {config.ai.provider !== 'none' && (
          <>
            <div className="form-group">
              <label className="form-label">API Key</label>
              <input
                type="password"
                className="form-input"
                value={config.ai.apiKey}
                onChange={(e) => onConfigChange('ai.apiKey', e.target.value)}
                placeholder="sk-..."
              />
            </div>

            <div className="form-group">
              <label className="form-label">模型选择</label>
              <select
                className="form-select"
                value={config.ai.model}
                onChange={(e) => onConfigChange('ai.model', e.target.value)}
              >
                {config.ai.provider === 'openai' && (
                  <>
                    <option value="gpt-4o-mini">GPT-4o Mini (推荐)</option>
                    <option value="gpt-4o">GPT-4o</option>
                    <option value="gpt-3.5-turbo">GPT-3.5 Turbo</option>
                  </>
                )}
                {config.ai.provider === 'anthropic' && (
                  <>
                    <option value="claude-3-5-haiku-latest">Claude 3.5 Haiku (推荐)</option>
                    <option value="claude-3-5-sonnet-latest">Claude 3.5 Sonnet</option>
                    <option value="claude-3-opus-latest">Claude 3 Opus</option>
                  </>
                )}
                {config.ai.provider === 'ollama' && (
                  <>
                    <option value="qwen">Qwen (推荐)</option>
                    <option value="llama3">Llama 3</option>
                    <option value="mistral">Mistral</option>
                  </>
                )}
              </select>
            </div>
          </>
        )}

        <div className="card" style={{ background: 'var(--bg-tertiary)', marginTop: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '20px' }}>💡</span>
            <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
              当前使用规则引擎进行对话分析，无需 API Key。
              如需更智能的深度分析，可配置 AI 服务。
            </div>
          </div>
        </div>
      </div>

      {/* Capture Settings */}
      <div className="settings-section">
        <h3 className="settings-section-title">捕获配置</h3>

        <div className="form-group">
          <label className="form-label">捕获方式</label>
          <select
            className="form-select"
            value={config.capture.mode}
            onChange={(e) => onConfigChange('capture.mode', e.target.value)}
          >
            <option value="clipboard">剪贴板监听</option>
            <option value="browser">浏览器插件</option>
            <option value="shortcut">系统快捷键</option>
          </select>
        </div>

        <div className="toggle-container">
          <div className="toggle-label">
            <span className="toggle-label-text">自动捕获</span>
            <span className="toggle-label-desc">自动监听剪贴板变化</span>
          </div>
          <label className="toggle">
            <input
              type="checkbox"
              checked={config.capture.autoEnabled}
              onChange={(e) => onConfigChange('capture.autoEnabled', e.target.checked)}
            />
            <span className="toggle-slider"></span>
          </label>
        </div>

        {config.capture.autoEnabled && (
          <div className="form-group">
            <label className="form-label">自动捕获间隔</label>
            <select
              className="form-select"
              value={config.capture.autoInterval}
              onChange={(e) => onConfigChange('capture.autoInterval', parseInt(e.target.value))}
            >
              <option value="5000">5 秒</option>
              <option value="10000">10 秒</option>
              <option value="30000">30 秒</option>
            </select>
          </div>
        )}

        <div className="form-group">
          <label className="form-label">触发快捷键</label>
          <input
            type="text"
            className="form-input"
            value={config.capture.triggerShortcut}
            onChange={(e) => onConfigChange('capture.triggerShortcut', e.target.value)}
            placeholder="CommandOrControl+Shift+S"
          />
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            使用 Electron 快捷键格式，如 CommandOrControl+Shift+S
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">捕获深度</label>
          <select
            className="form-select"
            value={config.capture.captureDepth}
            onChange={(e) => onConfigChange('capture.captureDepth', parseInt(e.target.value))}
          >
            <option value="1">仅当前对话</option>
            <option value="3">包含前 3 轮</option>
            <option value="5">包含前 5 轮</option>
          </select>
        </div>
      </div>

      {/* Behavior Settings */}
      <div className="settings-section">
        <h3 className="settings-section-title">行为配置</h3>

        <div className="toggle-container">
          <div className="toggle-label">
            <span className="toggle-label-text">自动保存</span>
            <span className="toggle-label-desc">高置信度对话自动保存到 Obsidian</span>
          </div>
          <label className="toggle">
            <input
              type="checkbox"
              checked={config.behavior.autoSave}
              onChange={(e) => onConfigChange('behavior.autoSave', e.target.checked)}
            />
            <span className="toggle-slider"></span>
          </label>
        </div>

        <div className="form-group">
          <label className="form-label">低置信度处理</label>
          <select
            className="form-select"
            value={config.behavior.lowConfidenceHandling}
            onChange={(e) => onConfigChange('behavior.lowConfidenceHandling', e.target.value)}
          >
            <option value="discard">自动丢弃</option>
            <option value="queue">进入待确认队列</option>
            <option value="save">仍然保存</option>
          </select>
        </div>

        <div className="toggle-container">
          <div className="toggle-label">
            <span className="toggle-label-text">保存通知</span>
            <span className="toggle-label-desc">保存成功后显示系统通知</span>
          </div>
          <label className="toggle">
            <input
              type="checkbox"
              checked={config.behavior.notifyOnSave}
              onChange={(e) => onConfigChange('behavior.notifyOnSave', e.target.checked)}
            />
            <span className="toggle-slider"></span>
          </label>
        </div>

        <div className="toggle-container">
          <div className="toggle-label">
            <span className="toggle-label-text">开机自启</span>
            <span className="toggle-label-desc">系统启动时自动运行</span>
          </div>
          <label className="toggle">
            <input
              type="checkbox"
              checked={config.behavior.launchAtStartup}
              onChange={(e) => onConfigChange('behavior.launchAtStartup', e.target.checked)}
            />
            <span className="toggle-slider"></span>
          </label>
        </div>
      </div>
    </div>
  );
};

export default SettingsTab;
