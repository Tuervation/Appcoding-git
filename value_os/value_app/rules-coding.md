

采用 **Vibecoding**（即由 AI 驱动的大规模代码生成和迭代）模式开发时，最大的痛点在于：**随着代码量增长，AI 容易“迷失”在上下文里，导致它给出的补丁破坏了原有逻辑，或者每次调试都要你粘贴几百行代码。**

为了实现高效的“局部手术”而非“全马换血”，我建议你在工程初期就埋入以下一套 **AI 友好型架构规范**：

---

## 1. 模块化“围栏”标记 (Boundary Tagging)

在代码中使用特殊的注释标记，让 AI 能迅速定位它所负责的区域。这能避免 AI 在修改一个函数时，把整个文件的 Import 逻辑搞乱。

- **做法：** 在核心逻辑（如 AI 分发器、数据库写入、语音流处理）前后加注。
    
- **示例 (Node.js)：**
    
    TypeScript
    
    ```
    // [@MODULE: AI_DISPATCHER_START]
    // 逻辑：负责将 LLM JSON 分发至不同的 Service
    export const dispatchValue = async (payload: any) => {
        // ... 核心代码
    }
    // [@MODULE: AI_DISPATCHER_END]
    ```
    
- **好处：** 你可以直接对 AI 说：“请优化 `[@MODULE: AI_DISPATCHER]` 块内的错误处理逻辑”，它给出的代码块你可以直接替换，而不影响文件其他部分。
    

---

## 2. 关键节点“语义化 Log”输出

为了提升调试效率，Log 不能只打印 `Error`，要打印**“意图”**。这能让你在 Vibecoding 报错时，直接把 Log 喂给 AI，它能立刻定位是哪个环节崩了。

- **规范：** `[阶段] -> [动作] -> [输入快照] -> [结果]`
    
- **示例：**
    
    TypeScript
    
    ```
    console.log(`[STAGE:LLM_PARSE] [ACTION:PROMPT_SENT] [INPUT:${rawText.substring(0,20)}]`);
    // ... 调用 API
    console.log(`[STAGE:LLM_PARSE] [RESULT:SUCCESS] [INTENT:${res.intent}]`);
    ```
    
- **调试建议：** 开发一个 `/debug/last-trace` 接口，一键导出最近 5 分钟的语义化 Log。AI 看到这种带标签的日志，修复成功率提升 80% 以上。
    

---

## 3. “契约式”接口定义 (Schema-First)

Vibecoding 最怕“由于 A 修改了字段名，导致 B 挂了”。

- **建议：** 强行隔离 **类型定义**。
    
- **做法：** 建立一个 `shared/types.ts`。所有的 AI 解析 JSON、数据库模型、API 返回值都严格遵守这个文件。
    
- **调试效率：** 当报错时，先检查类型定义。只要类型（契约）没变，局部代码的重构就不会引发全局崩溃。
    

---

## 4. 针对 Flutter 的“热重载”优化

Flutter 配合 Vibecoding 时，容易因为 Widget 树嵌套过深导致难以局部调试。

- **解耦 UI 与逻辑：** 强制使用 **Controller/Provider 模式**。
    
    - 不要在 UI 文件里写 `onPressed: () async { ... 50行逻辑 ... }`。
        
    - 只调用 `ref.read(taskProvider.notifier).addTask()`。
        
- **好处：** 你可以让 AI 只修改逻辑层的 `TaskNotifier`，UI 层完全不动。这能利用 Flutter 的热重载（Hot Reload）秒级看到结果，无需重新加载整个工程。
    

---

## 5. 建立“影子环境”调试 (Shadow Mocking)

在 Vibecoding 中，频繁调用真实的 Whisper/GPT 接口既慢又贵。

- **建议：** 建立一个 `mock_ai_responses.json`。
    
- **做法：** 开发一个环境变量 `USE_MOCK_AI=true`。当开启时，后端不调 API，而是随机返回预设好的 JSON。
    
- **好处：** 极速迭代 UI 和数据库写入逻辑。只有当整体流程跑通时，再关掉 Mock 测试真实 AI 效果。
    

---

## 6. 自动化的“上下文快照” (Context Snapshot)

当你向 AI 提问时，不要手动复制文件。写一个简单的脚本（比如 `npm run ctx`），自动搜集：

1. `shared/types.ts` (契约)
    
2. 当前正在修改的模块代码 (带标记的部分)
    
3. 最近的一条报错 Log



这份 `shared/types.ts` 是整个系统的“宪法”。在 Vibecoding 模式下，只要 AI 遵循这份定义，后端逻辑、数据库操作和前端渲染就不会产生歧义。

我按照**模块化标记**和**可扩展性**原则为你编写了这份核心契约文件。

---

## `shared/types.ts` - 系统核心类型定义

TypeScript

```
/**
 * [@MODULE: CORE_TYPES_START]
 * 核心枚举与基础定义
 */

export enum EntityType {
  TASK = 'TASK',
  EXPENSE = 'EXPENSE',
  NOTE = 'NOTE',
  UNKNOWN = 'UNKNOWN'
}

export enum Priority {
  HIGH = 1,
  MEDIUM = 2,
  LOW = 3
}

export enum TaskStatus {
  TODO = 'todo',
  IN_PROGRESS = 'in_progress',
  DONE = 'done',
  ARCHIVED = 'archived'
}

/**
 * [@SUBMODULE: AI_EXCHANGE_SCHEMA]
 * AI 解析后返回的标准 JSON 协议
 */
export interface AIParseResult {
  intent: EntityType;
  action: 'CREATE' | 'UPDATE' | 'QUERY' | 'DELETE';
  confidence_score: number;
  data: {
    title: string;
    content?: string;
    datetime?: string; // ISO 8601
    priority?: Priority;
    amount?: number;
    currency?: string;
    category?: string;
    tags?: string[];
    subtasks?: Array<{ title: string; status: TaskStatus }>;
  };
  need_confirmation: boolean;
  follow_up_question?: string;
  session_id?: string; // 用于多轮对话追踪
}

/**
 * [@SUBMODULE: DATABASE_MODELS]
 * 数据库实体模型 (PostgreSQL 映射)
 */

export interface User {
  user_id: string;
  username: string;
  email: string;
  created_at: Date;
}

export interface Task {
  task_id: string;
  user_id: string;
  parent_id?: string | null; // 实现子任务拆解
  title: string;
  description?: string;
  priority: Priority;
  status: TaskStatus;
  due_date?: Date;
  raw_text?: string;        // 原始语音文本
  ai_metadata?: Record<string, any>; // 扩展字段
  created_at: Date;
  updated_at: Date;
}

export interface Expense {
  expense_id: string;
  user_id: string;
  task_id?: string | null;   // 关联任务 ID
  amount: number;
  currency: string;
  category: string;
  is_budget: boolean;        // 区分预算与实际支出
  remark?: string;
  spent_at: Date;
  created_at: Date;
}

export interface Note {
  note_id: string;
  user_id: string;
  task_id?: string | null;
  title: string;
  content: string;
  summary?: string;          // AI 自动生成的摘要
  tags: string[];
  created_at: Date;
}

/**
 * [@SUBMODULE: DEBUG_LOG_SCHEMA]
 * 用于 Vibecoding 调试的语义化日志结构
 */
export interface DebugTrace {
  timestamp: string;
  stage: 'STT' | 'LLM_PARSE' | 'DB_WRITE' | 'PUSH_NOTIFY';
  action: string;
  input_snapshot: any;
  output_snapshot: any;
  error?: string;
}

// [@MODULE: CORE_TYPES_END]
```