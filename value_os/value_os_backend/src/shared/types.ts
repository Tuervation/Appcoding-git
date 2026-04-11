/**
 * [@MODULE: CORE_TYPES_START]
 * 核心枚举与基础定义 - 与 Flutter 端保持一致
 */

// [@SUBMODULE: ENTITY_TYPES]
export enum EntityType {
  TASK = 'TASK',
  EXPENSE = 'EXPENSE',
  NOTE = 'NOTE',
  SEARCH = 'SEARCH',
  UNKNOWN = 'UNKNOWN'
}

// [@SUBMODULE: PRIORITY_ENUM]
export enum Priority {
  HIGH = 1,
  MEDIUM = 2,
  LOW = 3
}

// [@SUBMODULE: TASK_STATUS_ENUM]
export enum TaskStatus {
  TODO = 'todo',
  IN_PROGRESS = 'in_progress',
  DONE = 'done',
  ARCHIVED = 'archived'
}

// [@MODULE: CORE_TYPES_END]

// ============================================================

/**
 * [@MODULE: API_SCHEMA_START]
 * AI 解析后返回的标准 JSON 协议
 */

// [@SUBMODULE: AI_PARSE_RESULT]
export interface AIParseResult {
  intent: EntityType;
  action: 'CREATE' | 'UPDATE' | 'QUERY' | 'DELETE' | 'SEARCH';
  confidence_score: number;
  data: AIParseData;
  need_confirmation: boolean;
  follow_up_question?: string;
  session_id?: string;
}

export interface AIParseData {
  title: string;
  content?: string;
  datetime?: string;
  priority?: Priority;
  amount?: number;
  currency?: string;
  category?: string;
  tags?: string[];
  subtasks?: Array<{ title: string; status: TaskStatus }>;
  keyword?: string;
  type?: 'task' | 'expense' | 'note' | 'all';
  status?: TaskStatus;
  startDate?: string;
  endDate?: string;
}

// [@SUBMODULE: SEARCH_RESULT]
export interface SearchResult {
  tasks: Task[];
  expenses: Expense[];
  notes: Note[];
  total: number;
}

// 数据库实体类型（完整类型）
export interface Task {
  task_id: string;
  user_id: string;
  title: string;
  description: string | null;
  priority: number;
  status: string;
  due_date: Date | null;
  created_at: Date;
  updated_at?: Date;
  raw_text: string | null;
  parent_id: string | null;
  ai_metadata?: unknown;
  subtasks?: Task[];
}

export interface Expense {
  expense_id: string;
  user_id: string;
  task_id: string | null;
  amount: number;
  currency: string;
  category: string;
  is_budget: boolean;
  remark: string | null;
  spent_at: Date;
  created_at: Date;
  updated_at?: Date;
}

export interface Note {
  note_id: string;
  user_id: string;
  task_id: string | null;
  title: string;
  content: string;
  summary: string | null;
  tags: string[];
  created_at: Date;
  updated_at?: Date;
}

// [@MODULE: API_SCHEMA_END]
