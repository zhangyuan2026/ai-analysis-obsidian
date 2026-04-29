import React, { useState, useEffect } from 'react';

interface QueuedNote {
  id: string;
  title: string;
  type: string;
  confidence: number;
  preview: string;
}

const AnalysisQueueTab: React.FC = () => {
  const [queue, setQueue] = useState<QueuedNote[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadQueue();
  }, []);

  const loadQueue = async () => {
    try {
      const data = await window.electronAPI?.getAnalysisQueue();
      setQueue((data as QueuedNote[]) || []);
    } catch (error) {
      console.error('Failed to load queue:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async (noteId: string) => {
    try {
      await window.electronAPI?.confirmLowConfidence(noteId);
      setQueue(queue.filter(n => n.id !== noteId));
    } catch (error) {
      console.error('Failed to confirm note:', error);
    }
  };

  const handleDiscard = async (noteId: string) => {
    try {
      await window.electronAPI?.discardLowConfidence(noteId);
      setQueue(queue.filter(n => n.id !== noteId));
    } catch (error) {
      console.error('Failed to discard note:', error);
    }
  };

  const getConfidenceClass = (confidence: number) => {
    if (confidence >= 0.7) return 'confidence-high';
    if (confidence >= 0.4) return 'confidence-medium';
    return 'confidence-low';
  };

  return (
    <div>
      <div className="section-header">
        <h2 className="section-title">分析队列</h2>
        <span style={{ color: 'var(--text-secondary)' }}>
          {queue.length} 条待处理
        </span>
      </div>

      <div className="card" style={{ marginBottom: '20px', background: 'var(--bg-tertiary)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span style={{ fontSize: '24px' }}>⚠️</span>
          <div>
            <div style={{ fontWeight: 600, marginBottom: '4px' }}>低置信度待确认</div>
            <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
              这些对话置信度低于60%，需要您确认是否保存到知识库
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="empty-state">
          <div className="empty-state-icon">⏳</div>
          <div className="empty-state-title">加载中...</div>
        </div>
      ) : queue.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">✅</div>
          <div className="empty-state-title">队列为空</div>
          <p>所有对话都已处理完毕</p>
        </div>
      ) : (
        <div>
          {queue.map((note) => (
            <div key={note.id} className="card">
              <div className="card-header">
                <span className="card-title">{note.title}</span>
                <span className={`confidence-badge ${getConfidenceClass(note.confidence)}`}>
                  {Math.round(note.confidence * 100)}%
                </span>
              </div>
              <div style={{ marginBottom: '12px' }}>
                <span className="tag">{note.type}</span>
              </div>
              <div
                style={{
                  fontSize: '13px',
                  color: 'var(--text-secondary)',
                  background: 'var(--bg-tertiary)',
                  padding: '12px',
                  borderRadius: '4px',
                  marginBottom: '12px',
                  maxHeight: '100px',
                  overflow: 'hidden',
                }}
              >
                {note.preview}
              </div>
              <div style={{ display: 'flex', gap: '12px' }}>
                <button
                  className="btn btn-success"
                  onClick={() => handleConfirm(note.id)}
                >
                  确认保存
                </button>
                <button
                  className="btn btn-danger"
                  onClick={() => handleDiscard(note.id)}
                >
                  丢弃
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="card" style={{ marginTop: '24px' }}>
        <div className="card-header">
          <span className="card-title">置信度说明</span>
        </div>
        <div style={{ color: 'var(--text-secondary)', lineHeight: 1.8 }}>
          <p style={{ marginBottom: '8px' }}>
            <span className="confidence-badge confidence-high">70%+</span> 高置信度，自动保存
          </p>
          <p style={{ marginBottom: '8px' }}>
            <span className="confidence-badge confidence-medium">40-70%</span> 中置信度，进入待确认队列
          </p>
          <p>
            <span className="confidence-badge confidence-low">&lt;40%</span> 低置信度，默认丢弃（可在设置中更改）
          </p>
        </div>
      </div>
    </div>
  );
};

export default AnalysisQueueTab;
