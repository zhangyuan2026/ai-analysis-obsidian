import React, { useState, useEffect } from 'react';
import CaptureTab from './components/CaptureTab';
import KnowledgeBaseTab from './components/KnowledgeBaseTab';
import AnalysisQueueTab from './components/AnalysisQueueTab';
import SettingsTab from './components/SettingsTab';

type TabType = 'capture' | 'knowledge' | 'queue' | 'settings';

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

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabType>('capture');
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [status, setStatus] = useState<'idle' | 'capturing' | 'analyzing' | 'saved'>('idle');

  useEffect(() => {
    loadConfig();

    // Listen for events from main process
    window.electronAPI?.onTrayClick?.(() => {
      // Handle tray click
    });

    window.electronAPI?.onTriggerCapture?.(() => {
      setActiveTab('capture');
    });

    window.electronAPI?.onOpenSettings?.(() => {
      setActiveTab('settings');
    });
  }, []);

  const loadConfig = async () => {
    try {
      const cfg = await window.electronAPI?.getConfig();
      if (cfg) {
        setConfig(cfg as AppConfig);
      }
    } catch (error) {
      console.error('Failed to load config:', error);
    }
  };

  const handleConfigChange = async (key: string, value: unknown) => {
    try {
      await window.electronAPI?.setConfig(key, value);
      await loadConfig();
    } catch (error) {
      console.error('Failed to save config:', error);
    }
  };

  const handleCapture = async (content: string) => {
    setStatus('capturing');
    try {
      await window.electronAPI?.captureManual(content);
      setStatus('saved');
      setTimeout(() => setStatus('idle'), 3000);
    } catch (error) {
      console.error('Capture failed:', error);
      setStatus('idle');
    }
  };

  const tabs: { id: TabType; label: string }[] = [
    { id: 'capture', label: '对话捕获' },
    { id: 'knowledge', label: '知识库' },
    { id: 'queue', label: '分析队列' },
    { id: 'settings', label: '设置' },
  ];

  const statusLabels = {
    idle: '待机中',
    capturing: '捕获中...',
    analyzing: '分析中...',
    saved: '已保存',
  };

  const statusClasses = {
    idle: 'status-idle',
    capturing: 'status-capturing',
    analyzing: 'status-analyzing',
    saved: 'status-saved',
  };

  return (
    <div className="app-container">
      <header className="app-header">
        <h1 className="app-title">AI知识沉淀工具</h1>
        <div className="header-actions">
          <span className={`capture-status ${statusClasses[status]}`}>
            {status === 'capturing' && '⏳'}
            {status === 'analyzing' && '🔍'}
            {status === 'saved' && '✅'}
            {status === 'idle' && '🟢'}
            {statusLabels[status]}
          </span>
        </div>
      </header>

      <nav className="tab-navigation">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            className={`tab-button ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <main className="main-content">
        <div className={`tab-content ${activeTab === 'capture' ? 'active' : ''}`}>
          <CaptureTab onCapture={handleCapture} status={status} />
        </div>
        <div className={`tab-content ${activeTab === 'knowledge' ? 'active' : ''}`}>
          <KnowledgeBaseTab />
        </div>
        <div className={`tab-content ${activeTab === 'queue' ? 'active' : ''}`}>
          <AnalysisQueueTab />
        </div>
        <div className={`tab-content ${activeTab === 'settings' ? 'active' : ''}`}>
          <SettingsTab config={config} onConfigChange={handleConfigChange} />
        </div>
      </main>
    </div>
  );
};

export default App;
