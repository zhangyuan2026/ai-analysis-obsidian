"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConversationAnalyzer = void 0;
const electron_log_1 = __importDefault(require("electron-log"));
// Keywords for quick classification
const classificationRules = {
    bug_fix: {
        keywords: ['error', '报错', '异常', 'bug', 'fix', '修复', '解决', 'issue', '问题', 'failed', '失败', 'exception'],
        weight: 1.0,
    },
    solution_design: {
        keywords: ['架构', '设计', '方案', '怎么做', 'how to', '设计模式', 'architecture', 'design', 'pattern', 'strategy'],
        weight: 0.9,
    },
    code_optimization: {
        keywords: ['优化', '改进', '性能', '重构', 'refactor', 'optimize', 'performance', 'efficient', 'faster', 'better'],
        weight: 0.85,
    },
    config_tutorial: {
        keywords: ['配置', '安装', '设置', '环境', 'setup', 'install', 'config', 'configure', 'env', 'PATH'],
        weight: 0.8,
    },
    concept_explanation: {
        keywords: ['什么是', '解释一下', '区别', '是什么', '概念', '原理', 'how does', 'what is', 'difference between', 'explain'],
        weight: 0.7,
    },
    uncategorized: {
        keywords: [],
        weight: 0,
    },
};
class ConversationAnalyzer {
    analyze(content) {
        electron_log_1.default.info('Analyzing conversation...');
        // Quick classification based on keywords
        const type = this.classifyConversation(content);
        // Check if valuable
        const isValuable = this.checkValue(content, type);
        // Calculate confidence
        const confidence = this.calculateConfidence(content, type);
        // Extract structured information
        const extracted = this.extractInformation(content, type);
        const result = {
            type,
            title: extracted.title,
            problem: extracted.problem,
            rootCause: extracted.rootCause,
            solution: extracted.solution,
            steps: extracted.steps,
            codeSnippet: extracted.codeSnippet,
            keyPoints: extracted.keyPoints,
            tags: extracted.tags,
            difficulty: extracted.difficulty,
            confidence,
            isValuable,
            originalContent: content,
        };
        electron_log_1.default.info(`Analysis complete: type=${type}, confidence=${confidence}, valuable=${isValuable}`);
        return result;
    }
    classifyConversation(content) {
        const scores = {
            bug_fix: 0,
            solution_design: 0,
            code_optimization: 0,
            config_tutorial: 0,
            concept_explanation: 0,
            uncategorized: 0,
        };
        for (const [type, rule] of Object.entries(classificationRules)) {
            for (const keyword of rule.keywords) {
                if (content.toLowerCase().includes(keyword.toLowerCase())) {
                    scores[type] += rule.weight;
                }
            }
        }
        // Find the type with highest score
        let maxScore = 0;
        let maxType = 'uncategorized';
        for (const [type, score] of Object.entries(scores)) {
            if (score > maxScore) {
                maxScore = score;
                maxType = type;
            }
        }
        // If no clear winner, mark as uncategorized
        if (maxScore < 0.3) {
            return 'uncategorized';
        }
        return maxType;
    }
    checkValue(content, type) {
        // Must have sufficient length
        if (content.length < 50) {
            return false;
        }
        // Must have code blocks or clear steps
        const hasCode = /```[\s\S]*?```/.test(content);
        const hasSteps = /\d+\.\s+\w+/.test(content);
        const hasCommands = /\$\s+\w+|npm\s+|git\s+|docker\s+/i.test(content);
        // Check for confirmation words (indicating successful resolution)
        const hasConfirmation = /(?:解决了|可以了|thanks?|worked|success|solved|fixed)/i.test(content);
        // Bug fixes are valuable if they have confirmation
        if (type === 'bug_fix' && hasConfirmation) {
            return true;
        }
        // Solution design and code optimization are valuable with code
        if ((type === 'solution_design' || type === 'code_optimization') && hasCode) {
            return true;
        }
        // 放宽标准：只要内容超过100字符，认为是有价值的
        // 主要是技术文档/对话内容，都应该被保存
        if (content.length > 100) {
            return true;
        }
        return false;
    }
    calculateConfidence(content, type) {
        let confidence = 0.5; // Base confidence
        // Length factor (more content = higher confidence, up to 0.8)
        confidence += Math.min(content.length / 2000, 0.3);
        // Code blocks factor
        const codeBlockMatches = content.match(/```[\s\S]*?```/g);
        if (codeBlockMatches) {
            confidence += Math.min(codeBlockMatches.length * 0.1, 0.2);
        }
        // Step indicators
        if (/\d+\.\s+\w+/.test(content)) {
            confidence += 0.1;
        }
        // Confirmation words
        if (/(?:解决了|可以了|thanks?|worked|success|solved|fixed)/i.test(content)) {
            confidence += 0.1;
        }
        // Type-specific adjustments
        if (type === 'bug_fix') {
            // Bug fixes with error messages are more reliable
            if (/error|exception|failed/i.test(content)) {
                confidence += 0.1;
            }
        }
        return Math.min(confidence, 1.0);
    }
    extractInformation(content, type) {
        // Extract code blocks
        const codeMatches = content.match(/```(?:\w+)?\n?([\s\S]*?)```/g);
        const codeSnippets = codeMatches?.map((m) => m.replace(/```\w*\n?/, '').replace(/```$/, '')) || [];
        // Extract steps
        const stepMatches = content.match(/(?:^|\n)\s*(?:\d+[.)]\s*|\-\s*|\*\s*)(.+?)(?=\n|$)/g);
        const steps = stepMatches?.map((s) => s.replace(/^\s*[\d*\-]+[.)]\s*/, '').trim()).filter((s) => s.length > 10) || [];
        // Extract key points (lines starting with • or - or numbered that are short)
        const keyPointMatches = content.match(/(?:^|\n)\s*[\-\*•]\s+(.{5,50})(?:\n|$)/g);
        const keyPoints = keyPointMatches?.map((k) => k.replace(/^\s*[\-\*•]\s+/, '').trim()) || [];
        // Generate title from first line or first code comment
        const firstLine = content.split('\n')[0].trim();
        const title = this.generateTitle(firstLine, type);
        // Extract problem statement
        const problem = this.extractProblem(content);
        // Extract root cause (for bug fixes)
        const rootCause = type === 'bug_fix' ? this.extractRootCause(content) : '';
        // Extract solution
        const solution = this.extractSolution(content);
        // Generate tags
        const tags = this.generateTags(content, type);
        // Determine difficulty
        const difficulty = this.determineDifficulty(content, type);
        return {
            title,
            problem,
            rootCause,
            solution,
            steps,
            codeSnippet: codeSnippets.join('\n\n'),
            keyPoints,
            tags,
            difficulty,
        };
    }
    generateTitle(firstLine, type) {
        // Remove common prefixes
        let title = firstLine
            .replace(/^(?:user|用户|ai|assistant|claude)[:：]\s*/i, '')
            .replace(/^(?:请问|我想问|问一下|how do i|how can i|i want to|i need to)/i, '')
            .trim();
        // Truncate if too long
        if (title.length > 50) {
            title = title.substring(0, 47) + '...';
        }
        // Add type prefix
        const typePrefixes = {
            bug_fix: 'Bug修复',
            solution_design: '方案设计',
            code_optimization: '代码优化',
            config_tutorial: '配置教程',
            concept_explanation: '概念解释',
            uncategorized: '知识记录',
        };
        if (!title) {
            title = typePrefixes[type];
        }
        return title;
    }
    extractProblem(content) {
        // Look for problem statements
        const problemPatterns = [
            /(?:问题|issue|problem|错误|报错)[:：]\s*(.+?)(?:\n\n|\n##|$)/is,
            /(?:我想|我想问|i want to|i need to|how do i)[:：]\s*(.+?)(?:\n\n|\n##|$)/is,
        ];
        for (const pattern of problemPatterns) {
            const match = content.match(pattern);
            if (match) {
                return match[1].trim().substring(0, 200);
            }
        }
        // Fall back to first meaningful line (not code, not empty)
        const lines = content.split('\n');
        for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed.length > 10 && trimmed.length < 200 && !trimmed.startsWith('```') && !trimmed.startsWith('<')) {
                return trimmed;
            }
        }
        // Last resort: first 200 chars of content
        return content.substring(0, 200).trim();
    }
    extractRootCause(content) {
        const causePatterns = [
            /(?:原因|root cause|cause|之所以)[:：]\s*(.+?)(?:\n\n|\n##|$)/is,
            /(?:是因为|由于)[:：]\s*(.+?)(?:\n\n|\n##|$)/is,
        ];
        for (const pattern of causePatterns) {
            const match = content.match(pattern);
            if (match) {
                return match[1].trim().substring(0, 200);
            }
        }
        return '';
    }
    extractSolution(content) {
        // Look for solution sections
        const solutionPatterns = [
            /(?:解决方案|solution|解决方法|答案|answer)[:：]\s*(.+?)(?:\n\n##|\n#|$)/is,
            /(?:here'?s (?:the |a )?(?:solution|answer))[:：]?\s*(.+?)(?:\n\n##|\n#|$)/is,
        ];
        for (const pattern of solutionPatterns) {
            const match = content.match(pattern);
            if (match) {
                return match[1].trim().substring(0, 500);
            }
        }
        // Otherwise, extract the most substantive paragraph (not code)
        const paragraphs = content.split(/\n\n+/);
        let longestParagraph = '';
        for (const para of paragraphs) {
            if (para.length > longestParagraph.length && !para.startsWith('```') && para.trim().length > 20) {
                longestParagraph = para;
            }
        }
        if (longestParagraph.trim()) {
            return longestParagraph.trim().substring(0, 500);
        }
        // Last resort: use middle portion of content (skip first few lines which are usually title/intro)
        const lines = content.split('\n');
        if (lines.length > 3) {
            const middle = lines.slice(3, Math.min(10, lines.length)).join('\n');
            return middle.trim().substring(0, 500) || content.substring(0, 500);
        }
        return content.substring(0, 500);
    }
    generateTags(content, type) {
        const tags = [type];
        // Extract technology tags
        const techPatterns = [
            /\b(JavaScript|TypeScript|Python|Java|Go|Rust|C\+\+|React|Vue|Angular|Node\.?js|Django|Flask|Spring)\b/gi,
            /\b(Git|Docker|Kubernetes|AWS|Azure|GCP|Linux|Windows|Mac)\b/gi,
            /\b(MySQL|PostgreSQL|MongoDB|Redis|SQLite)\b/gi,
            /\b(API|REST|GraphQL|gRPC|JSON|XML)\b/gi,
            /\b(HTML|CSS|SASS|LESS)\b/gi,
        ];
        const foundTech = new Set();
        for (const pattern of techPatterns) {
            const matches = content.match(pattern);
            if (matches) {
                matches.forEach((tech) => foundTech.add(tech.toLowerCase()));
            }
        }
        foundTech.forEach((tech) => {
            if (!tags.includes(tech)) {
                tags.push(tech);
            }
        });
        // Limit tags
        return tags.slice(0, 5);
    }
    determineDifficulty(content, type) {
        const lines = content.split('\n').length;
        const codeLines = (content.match(/```[\s\S]*?```/g) || []).join('\n').split('\n').length;
        if (lines < 30 && codeLines < 20) {
            return '简单';
        }
        if (lines < 100 && codeLines < 50) {
            return '中等';
        }
        return '困难';
    }
}
exports.ConversationAnalyzer = ConversationAnalyzer;
