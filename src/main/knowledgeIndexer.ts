import fs from 'fs';
import path from 'path';
import log from 'electron-log';

export interface NoteMetadata {
  id: string;
  title: string;
  type: string;
  tags: string[];
  date: string;
  filePath: string;
  confidence: number;
  similarity?: number;
}

interface DatabaseNote {
  id: string;
  title: string;
  type: string;
  tags: string;
  date: string;
  file_path: string;
  confidence: number;
  content_preview: string;
}

export class KnowledgeIndexer {
  private dbPath: string;
  private notes: Map<string, DatabaseNote> = new Map();
  private pendingAnalysis: NoteMetadata[] = [];

  constructor() {
    const { app } = require('electron');
    const userDataPath = app.getPath('userData');
    this.dbPath = path.join(userDataPath, 'knowledge-index.json');
  }

  async initialize(): Promise<void> {
    // Load existing index
    if (fs.existsSync(this.dbPath)) {
      try {
        const data = JSON.parse(fs.readFileSync(this.dbPath, 'utf-8'));
        this.notes = new Map(Object.entries(data.notes || {}));
        this.pendingAnalysis = data.pendingAnalysis || [];
        log.info(`Loaded ${this.notes.size} notes from index`);
      } catch (error) {
        log.error('Error loading knowledge index:', error);
      }
    }
  }

  private save(): void {
    try {
      const data = {
        notes: Object.fromEntries(this.notes),
        pendingAnalysis: this.pendingAnalysis,
      };
      fs.writeFileSync(this.dbPath, JSON.stringify(data, null, 2), 'utf-8');
    } catch (error) {
      log.error('Error saving knowledge index:', error);
    }
  }

  async indexNote(note: { title: string; type: string; tags: string[]; date: string; confidence: number; problem: string }, filePath: string): Promise<void> {
    const id = this.generateId();

    const dbNote: DatabaseNote = {
      id,
      title: note.title,
      type: note.type,
      tags: note.tags.join(','),
      date: note.date,
      file_path: filePath,
      confidence: note.confidence,
      content_preview: note.problem.substring(0, 200),
    };

    this.notes.set(id, dbNote);
    this.save();

    log.info(`Note indexed: ${id} - ${note.title}`);
  }

  async findSimilar(note: { title: string; codeSnippet?: string; problem: string }): Promise<NoteMetadata[]> {
    const similarities: NoteMetadata[] = [];
    const noteWords = new Set(
      (note.title + ' ' + note.problem)
        .toLowerCase()
        .split(/\W+/)
        .filter((w) => w.length > 2)
    );

    for (const dbNote of this.notes.values()) {
      let similarity = 0;

      // Title similarity (simple word overlap)
      const titleWords = new Set(dbNote.title.toLowerCase().split(/\W+/).filter((w) => w.length > 2));
      const titleOverlap = [...noteWords].filter((w) => titleWords.has(w)).length;
      const titleSimilarity = titleOverlap / Math.max(noteWords.size, titleWords.size);

      // Content preview similarity
      const previewWords = new Set(dbNote.content_preview.toLowerCase().split(/\W+/).filter((w) => w.length > 2));
      const previewOverlap = [...noteWords].filter((w) => previewWords.has(w)).length;
      const previewSimilarity = previewOverlap / Math.max(noteWords.size, previewWords.size);

      // Combined similarity
      similarity = titleSimilarity * 0.6 + previewSimilarity * 0.4;

      // Code exact match check
      if (note.codeSnippet && dbNote.content_preview.includes(note.codeSnippet.substring(0, 50))) {
        similarity = Math.max(similarity, 0.9);
      }

      if (similarity >= 0.6) {
        similarities.push({
          id: dbNote.id,
          title: dbNote.title,
          type: dbNote.type,
          tags: dbNote.tags.split(','),
          date: dbNote.date,
          filePath: dbNote.file_path,
          confidence: dbNote.confidence,
          similarity,
        });
      }
    }

    // Sort by similarity descending
    similarities.sort((a, b) => (b.similarity || 0) - (a.similarity || 0));

    return similarities;
  }

  getNoteById(id: string): (NoteMetadata & { filePath: string }) | null {
    const note = this.notes.get(id);
    if (!note) return null;

    return {
      id: note.id,
      title: note.title,
      type: note.type,
      tags: note.tags.split(','),
      date: note.date,
      filePath: note.file_path,
      confidence: note.confidence,
    };
  }

  getAllNotes(): NoteMetadata[] {
    return Array.from(this.notes.values()).map((note) => ({
      id: note.id,
      title: note.title,
      type: note.type,
      tags: note.tags.split(','),
      date: note.date,
      filePath: note.file_path,
      confidence: note.confidence,
    }));
  }

  async search(query: string): Promise<NoteMetadata[]> {
    const queryWords = query.toLowerCase().split(/\W+/).filter((w) => w.length > 1);
    const results: NoteMetadata[] = [];

    for (const note of this.notes.values()) {
      const score =
        queryWords.filter(
          (word) =>
            note.title.toLowerCase().includes(word) ||
            note.content_preview.toLowerCase().includes(word) ||
            note.tags.toLowerCase().includes(word)
        ).length;

      if (score > 0) {
        results.push({
          id: note.id,
          title: note.title,
          type: note.type,
          tags: note.tags.split(','),
          date: note.date,
          filePath: note.file_path,
          confidence: note.confidence,
        });
      }
    }

    return results;
  }

  addToPendingAnalysis(note: NoteMetadata): void {
    this.pendingAnalysis.push(note);
    this.save();
  }

  getPendingAnalysis(): NoteMetadata[] {
    return [...this.pendingAnalysis];
  }

  removePending(noteId: string): void {
    this.pendingAnalysis = this.pendingAnalysis.filter((n) => n.id !== noteId);
    this.save();
  }

  private generateId(): string {
    return `note_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  async buildLinks(): Promise<Map<string, string[]>> {
    // Build bidirectional links based on tags and titles
    const links = new Map<string, string[]>();
    const notesArray = Array.from(this.notes.values());

    for (const note of notesArray) {
      const related: string[] = [];

      for (const other of notesArray) {
        if (note.id === other.id) continue;

        // Check tag overlap
        const noteTags = new Set(note.tags.split(','));
        const otherTags = new Set(other.tags.split(','));

        if ([...noteTags].some((tag) => otherTags.has(tag))) {
          related.push(other.id);
          continue;
        }

        // Check title word overlap
        const noteWords = new Set(note.title.toLowerCase().split(/\W+/));
        const otherWords = new Set(other.title.toLowerCase().split(/\W+/));

        if ([...noteWords].filter((w) => otherWords.has(w) && w.length > 2).length >= 2) {
          related.push(other.id);
        }
      }

      links.set(note.id, related);
    }

    return links;
  }
}
