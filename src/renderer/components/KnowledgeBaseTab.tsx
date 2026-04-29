import React, { useState, useEffect } from 'react';

interface NoteMetadata {
  id: string;
  title: string;
  type: string;
  tags: string[];
  date: string;
  filePath: string;
  confidence: number;
}

const typeColors: Record<string, string> = {
  'Bug修复': 'tag-bug',
  '方案设计': 'tag-solution',
  '代码优化': 'tag-optimization',
  '配置教程': 'tag-config',
  '概念解释': 'tag',
  '未分类': 'tag',
};

const KnowledgeBaseTab: React.FC = () => {
  const [notes, setNotes] = useState<NoteMetadata[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadNotes();
  }, []);

  const loadNotes = async () => {
    try {
      const data = await window.electronAPI?.getKnowledgeBase();
      setNotes((data as NoteMetadata[]) || []);
    } catch (error) {
      console.error('Failed to load notes:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      loadNotes();
      return;
    }

    try {
      const results = await window.electronAPI?.searchNotes(searchQuery);
      setNotes((results as NoteMetadata[]) || []);
    } catch (error) {
      console.error('Search failed:', error);
    }
  };

  const filteredNotes = filterType === 'all'
    ? notes
    : notes.filter(note => note.type === filterType);

  const stats = {
    total: notes.length,
    bugFix: notes.filter(n => n.type === 'Bug修复').length,
    solutions: notes.filter(n => n.type === '方案设计').length,
    recent: notes.filter(n => {
      const noteDate = new Date(n.date);
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      return noteDate >= weekAgo;
    }).length,
  };

  const getConfidenceClass = (confidence: number) => {
    if (confidence >= 0.7) return 'confidence-high';
    if (confidence >= 0.4) return 'confidence-medium';
    return 'confidence-low';
  };

  return (
    <div>
      <div className="section-header">
        <h2 className="section-title">知识库</h2>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value">{stats.total}</div>
          <div className="stat-label">总笔记数</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.bugFix}</div>
          <div className="stat-label">Bug修复</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.solutions}</div>
          <div className="stat-label">方案设计</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.recent}</div>
          <div className="stat-label">本周新增</div>
        </div>
      </div>

      <div className="search-bar">
        <input
          type="text"
          className="search-input"
          placeholder="搜索笔记标题、内容或标签..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
        />
        <button className="btn btn-primary" onClick={handleSearch}>
          搜索
        </button>
        <select
          className="form-select"
          style={{ width: '150px' }}
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
        >
          <option value="all">全部类型</option>
          <option value="Bug修复">Bug修复</option>
          <option value="方案设计">方案设计</option>
          <option value="代码优化">代码优化</option>
          <option value="配置教程">配置教程</option>
          <option value="概念解释">概念解释</option>
          <option value="未分类">未分类</option>
        </select>
      </div>

      {loading ? (
        <div className="empty-state">
          <div className="empty-state-icon">⏳</div>
          <div className="empty-state-title">加载中...</div>
        </div>
      ) : filteredNotes.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">📝</div>
          <div className="empty-state-title">暂无笔记</div>
          <p>捕获对话后将自动保存在此处</p>
        </div>
      ) : (
        <div>
          {filteredNotes.map((note) => (
            <div key={note.id} className="list-item">
              <div className="list-item-header">
                <span className="list-item-title">{note.title}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span className={`confidence-badge ${getConfidenceClass(note.confidence)}`}>
                    {Math.round(note.confidence * 100)}%
                  </span>
                  <span className="list-item-date">{note.date}</span>
                </div>
              </div>
              <div style={{ marginBottom: '8px' }}>
                <span className={`tag ${typeColors[note.type] || 'tag'}`}>{note.type}</span>
                {note.tags.slice(0, 3).map((tag, i) => (
                  <span key={i} className="tag">{tag}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default KnowledgeBaseTab;
