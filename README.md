# AI知识沉淀工具

自动从 Claude 等 AI 对话中提炼有价值的技术解决方案、Bug 修复经验，生成结构化知识笔记并存入 Obsidian。

## 功能特性

### 核心功能
- **对话捕获**：支持剪贴板监听、浏览器插件、系统快捷键三种捕获方式
- **智能分析**：基于规则引擎的快速分类（Bug修复/方案设计/代码优化/配置教程/概念解释）
- **置信度评分**：自动评估提炼结果质量，低置信度进入待确认队列
- **知识去重**：基于标题相似度和内容匹配的智能去重检测
- **自动写入**：生成标准 Markdown 格式笔记，自动写入 Obsidian Vault

### 分类体系
- 🐛 Bug 修复
- 🏗️ 方案设计
- ⚡ 代码优化
- ⚙️ 配置教程
- 📖 概念解释

## 技术架构

- **桌面框架**：Electron 28
- **前端**：React 18 + TypeScript
- **构建工具**：Vite
- **存储**：JSON 文件（配置）+ Markdown（笔记）
- **日志**：electron-log

## 项目结构

```
├── src/
│   ├── main/                 # Electron 主进程
│   │   ├── index.ts         # 应用入口
│   │   ├── windowManager.ts # 窗口管理
│   │   ├── tray.ts          # 系统托盘
│   │   ├── shortcuts.ts     # 全局快捷键
│   │   ├── clipboardMonitor.ts  # 剪贴板监听
│   │   ├── analyzer.ts      # 规则引擎分析
│   │   ├── noteGenerator.ts # Markdown 生成
│   │   ├── knowledgeIndexer.ts # 知识索引
│   │   └── config.ts        # 配置管理
│   ├── preload/             # 预加载脚本
│   │   └── index.ts
│   └── renderer/            # React 渲染进程
│       ├── App.tsx
│       └── components/
│           ├── CaptureTab.tsx
│           ├── KnowledgeBaseTab.tsx
│           ├── AnalysisQueueTab.tsx
│           └── SettingsTab.tsx
├── browser-extension/       # Chrome 扩展
│   ├── manifest.json
│   ├── background.js
│   ├── content.js
│   └── styles.css
└── package.json
```

## 开发

### 安装依赖

```bash
npm install
```

### 开发模式

```bash
npm run dev
```

这会同时启动：
- Electron 主进程（TypeScript 编译后）
- React 开发服务器（Vite）

### 构建

```bash
npm run build
```

### 打包

```bash
npm run package
```

## 配置说明

### Obsidian 设置
- **Vault 路径**：本地 Obsidian 笔记库的根目录
- **存储目录**：相对 Vault 的存储路径（默认 `AI对话知识库`）

### 捕获配置
- **捕获方式**：剪贴板监听 / 浏览器插件 / 系统快捷键
- **触发快捷键**：默认 `CommandOrControl+Shift+S`
- **自动捕获间隔**：5秒 / 10秒 / 30秒

### 行为配置
- **自动保存**：高置信度对话自动保存
- **低置信度处理**：丢弃 / 进入待确认队列 / 仍然保存

## 使用方法

1. **启动应用**：配置 Obsidian 路径后，软件在后台运行
2. **触发捕获**：
   - 按 `Ctrl+Shift+S` 快捷键
   - 或点击系统托盘图标选择"立即捕获"
3. **查看结果**：笔记自动保存到 Obsidian，可在应用中浏览知识库

## 浏览器插件

安装 Chrome 扩展后，在 Claude.ai 页面会显示保存按钮，点击即可一键捕获当前对话。

安装方式：
1. 打开 `chrome://extensions/`
2. 开启"开发者模式"
3. 点击"加载已解压的扩展程序"
4. 选择 `browser-extension` 目录

## 隐私说明

- 所有对话数据在本地处理，不会上传到任何服务器
- AI API 调用需要用户明确授权
- 支持完全离线模式（使用规则引擎）
