"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.NoteGenerator = void 0;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const electron_log_1 = __importDefault(require("electron-log"));
class NoteGenerator {
    configManager;
    knowledgeIndexer;
    constructor(configManager, knowledgeIndexer) {
        this.configManager = configManager;
        this.knowledgeIndexer = knowledgeIndexer;
    }
    async generate(analysis) {
        const date = new Date().toISOString().split('T')[0];
        return {
            ...analysis,
            date,
        };
    }
    async saveNote(note) {
        const vaultPath = this.configManager.get('obsidian.vaultPath', '');
        const storageDir = this.configManager.get('obsidian.storageDir', 'AI对话知识库');
        if (!vaultPath) {
            throw new Error('Obsidian vault path not configured');
        }
        // Determine category folder
        const categoryFolder = this.getCategoryFolder(note.type);
        // Create directory structure
        const fullDir = path_1.default.join(vaultPath, storageDir, categoryFolder);
        fs_1.default.mkdirSync(fullDir, { recursive: true });
        // Generate filename
        const filename = this.generateFilename(note);
        const fullPath = path_1.default.join(fullDir, filename);
        // Generate markdown content
        const markdown = this.generateMarkdown(note);
        // Write file
        fs_1.default.writeFileSync(fullPath, markdown, 'utf-8');
        electron_log_1.default.info(`Note saved to: ${fullPath}`);
        return fullPath;
    }
    getCategoryFolder(type) {
        const folders = {
            bug_fix: 'Bug修复',
            solution_design: '方案设计',
            code_optimization: '代码优化',
            config_tutorial: '配置教程',
            concept_explanation: '概念解释',
            uncategorized: '未分类',
        };
        return folders[type];
    }
    generateFilename(note) {
        // Format: YYYY-MM-DD-{keywords}.md
        const date = note.date;
        const keywords = note.title
            .replace(/[<>:"/\\|?*]/g, '') // Remove invalid characters
            .replace(/\s+/g, '-') // Replace spaces with hyphens
            .substring(0, 50); // Limit length to 50 chars
        let filename = `${date}-${keywords}.md`;
        // Handle duplicates
        const vaultPath = this.configManager.get('obsidian.vaultPath', '');
        const storageDir = this.configManager.get('obsidian.storageDir', 'AI对话知识库');
        const fullDir = path_1.default.join(vaultPath, storageDir, this.getCategoryFolder(note.type));
        const fullPath = path_1.default.join(fullDir, filename);
        if (fs_1.default.existsSync(fullPath)) {
            // Add sequence number
            let seq = 1;
            while (fs_1.default.existsSync(path_1.default.join(fullDir, `${date}-${keywords}-${seq}.md`))) {
                seq++;
            }
            filename = `${date}-${keywords}-${seq}.md`;
        }
        return filename;
    }
    generateMarkdown(note) {
        const typeLabels = {
            bug_fix: 'Bug修复',
            solution_design: '方案设计',
            code_optimization: '代码优化',
            config_tutorial: '配置教程',
            concept_explanation: '概念解释',
            uncategorized: '未分类',
        };
        // YAML frontmatter
        const frontmatter = `---
title: ${note.title}
date: ${note.date}
tags: [${note.tags.join(', ')}]
type: ${typeLabels[note.type] || note.type}
source: Claude对话
confidence: ${Math.round(note.confidence * 100)}%
---

`;
        // 直接保存原始对话内容，不做任何提取格式化
        return frontmatter + `# ${note.title}\n\n## 📎 原始对话内容\n\n${note.originalContent}\n`;
    }
    detectCodeLanguage(code) {
        // Simple language detection
        if (code.includes('import ') && code.includes('from ')) {
            if (code.includes(' React') || code.includes('{ use'))
                return 'tsx';
            if (code.includes(': ') && code.includes(';'))
                return 'ts';
            return 'js';
        }
        if (code.includes('def ') && code.includes(':'))
            return 'python';
        if (code.includes('func ') && code.includes('package'))
            return 'go';
        if (code.includes('fn ') && code.includes('->'))
            return 'rust';
        if (code.includes('public class') || code.includes('private void'))
            return 'java';
        if (code.includes('#include'))
            return 'cpp';
        if (code.includes('SELECT ') || code.includes('INSERT'))
            return 'sql';
        if (code.includes('npm ') || code.includes('yarn '))
            return 'bash';
        if (code.includes('docker '))
            return 'bash';
        if (code.includes('git '))
            return 'bash';
        return '';
    }
    async mergeNotes(existingId, newNote) {
        // Get existing note metadata
        const existing = this.knowledgeIndexer.getNoteById(existingId);
        if (!existing) {
            throw new Error('Existing note not found');
        }
        // Read existing file
        let existingContent = '';
        try {
            existingContent = fs_1.default.readFileSync(existing.filePath, 'utf-8');
        }
        catch {
            // File might not exist, just save new one
            await this.saveNote(newNote);
            return;
        }
        // Append new information to existing note
        let mergedContent = existingContent + `\n\n---\n\n## 📝 补充记录 (${newNote.date})\n\n### 问题\n${newNote.problem}\n\n### 解决方案\n${newNote.solution}\n`;
        if (newNote.codeSnippet) {
            mergedContent += `\n### 补充代码\n\`\`\`\n${newNote.codeSnippet}\n\`\`\`\n`;
        }
        // Update existing file
        fs_1.default.writeFileSync(existing.filePath, mergedContent, 'utf-8');
        electron_log_1.default.info(`Notes merged: ${existing.filePath}`);
    }
}
exports.NoteGenerator = NoteGenerator;
