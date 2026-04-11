# Value App 页面与脚本分析

## 一、页面点击/链接关系分析

### 1.1 页面清单

本项目共有 **8个HTML页面**：

| 页面 | 功能 |
|------|------|
| index.html | 首页/主入口 |
| pages.html | 页面导航页 |
| interaction.html | 交互菜单页 |
| timeline.html | 日程管理 |
| expanded.html | 拓展日程 |
| expense.html | 费用管理 |
| knowledge.html | 知识管理 |
| settings.html | 个人设置 |

### 1.2 详细链接关系

#### index.html (首页)
入口页面，提供快捷菜单导航：
- → expanded.html (拓展日程)
- → timeline.html (日程管理)
- → expense.html (费用管理)
- → knowledge.html (知识管理)
- → settings.html (个人设置)

#### pages.html (页面导航页)
提供所有页面的链接入口：
- → index.html
- → interaction.html
- → expanded.html
- → timeline.html
- → expense.html
- → knowledge.html
- → settings.html

#### interaction.html (交互菜单页)
底部导航菜单：
- → timeline.html
- → expanded.html
- → expense.html
- → knowledge.html
- → index.html

#### timeline.html → interaction.html (通过JS: window.location.href)

#### expanded.html
- → interaction.html (JS)
- → timeline.html (JS)

#### expense.html → interaction.html (JS)

#### knowledge.html → interaction.html (JS)

#### settings.html → interaction.html (JS)

### 1.3 页面层级总结

```
入口层 (Landing)
┌──────────┐
│ index.html│ (首页)
└────┬─────┘
     │ 快速导航到: expanded/timeline/expense/knowledge/settings
     │
功能模块层 (Function)
┌──────────────┐  ┌────────────┐  ┌────────────┐
│ timeline.html│  │ expense.html│ │knowledge.js│
│  日程管理     │  │  费用管理   │  │  知识管理  │
└──────┬───────┘  └──────┬─────┘  └─────┬──────┘
       │                │             │
       └────────────────┬┴─────────────┘
                        ▼
                ┌────────────────┐
                │ expanded.html  │ (拓展日程)
                └────────────────┘
                       │
导航中枢 (Hub)
┌─────────────────────┐   ┌─────────────────────────┐
│ interaction.html    │   │ pages.html              │
│ (语音交互-沉浸式)    │   │ (页面导航入口)           │
└──────────┬──────────┘   └────────────┬────────────┘
```

### 1.4 关键发现

1. **核心导航中枢**: interaction.html 是沉浸式语音交互入口，配合侧边菜单提供导航
2. **双入口设计**: index.html（Timepage风格）和 pages.html（导航集线器）都可以作为主入口
3. **单向返回**: 功能模块(timeline/expanded/expense/knowledge/settings)通过JS返回按钮回到 interaction.html
4. **缺失链接**: interaction.html 侧边菜单中的"统计分析"和"设置"链接是 # 空链接（未实现）
5. **视觉风格**: 采用 Timepage 风格的深色主题，使用 iOS 系统字体栈

---

## 二、JS文件功能分析

本项目共有 **7个 JS 文件**，每个文件负责对应页面的交互逻辑：

| JS文件 | 对应页面 | 主要功能 |
|--------|----------|----------|
| script.js | index.html | 首页交互：快捷菜单、热点图、悬浮按钮 |
| interaction-script.js | interaction.html | 交互菜单：核心动画、语音录制、侧边菜单 |
| timeline-script.js | timeline.html | 日程管理：日期筛选、任务卡片、滚动导航 |
| expanded-script.js | expanded.html | 拓展日历：月视图切换、任务渲染、返回导航 |
| expense-script.js | expense.html | 费用管理：日期导航、支出统计、预算进度条 |
| knowledge-script.js | knowledge.html | 知识管理：标签筛选、便签卡片、搜索功能 |
| settings-script.js | settings.html | 个人设置：开关切换、设置项编辑、返回按钮 |

### 2.1 script.js (首页)
- 快捷菜单开关（点击按钮展开/收起）
- 热力图单元格点击选中效果
- 悬浮按钮点击动画
- 事件项点击反馈动画

### 2.2 interaction-script.js (交互菜单)
- 核心实体动画效果（光环、波纹）
- 麦克风录音状态切换
- 侧边菜单展开/收起
- 波形动画显示

### 2.3 timeline-script.js (日程管理)
- 月份切换（上/下月）
- 日期轨道滚动导航
- 按日期筛选任务卡片
- 返回按钮 → 跳转至 interaction.html
- 滚动方向检测

### 2.4 expanded-script.js (拓展日程)
- 日历月视图切换
- 任务卡片动态渲染
- 日期头部信息更新
- 返回按钮 → 跳转至 interaction.html 或 timeline.html

### 2.5 expense-script.js (费用管理)
- 月份日期导航
- 支出数据渲染
- 预算进度条动态更新
- 浮动收支汇总显示
- 返回按钮 → 跳转至 interaction.html

### 2.6 knowledge-script.js (知识管理)
- 标签筛选便签
- 瀑布流/网格布局
- 搜索功能
- 返回按钮 → 跳转至 interaction.html

### 2.7 settings-script.js (个人设置)
- 开关toggle切换状态
- 设置项点击编辑
- 返回按钮 → 跳转至 interaction.html

### 2.8 总结

这些 JS 文件都是 **页面级脚本**，采用 `DOMContentLoaded` 事件监听，确保页面DOM加载完成后执行。主要功能包括：

1. **导航逻辑** - 返回按钮统一跳转至 interaction.html
2. **UI交互** - 菜单展开、卡片筛选、按钮动画
3. **数据渲染** - 动态生成任务卡片、费用明细、便签内容
4. **状态管理** - 选中状态、开关切换、录音状态
