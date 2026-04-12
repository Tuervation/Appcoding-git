/**
 * [@MODULE: SHARED_STORAGE_START]
 * Prisma 数据库存储
 */

import { PrismaClient, Prisma } from '@prisma/client';
import { config } from '../config';

const globalForPrisma = global as unknown as { prisma: PrismaClient };

export const prisma = globalForPrisma.prisma || new PrismaClient({
  log: config.mode.env === 'development' ? ['query', 'error', 'warn'] : ['error'],
});

if (config.mode.env !== 'production') {
  globalForPrisma.prisma = prisma;
}

export interface TaskInput {
  user_id: string;
  title: string;
  description?: string;
  priority?: number;
  status?: string;
  due_date?: string;
  raw_text?: string;
  parent_id?: string;
  ai_metadata?: any;
}

export interface SubtaskInput {
  title: string;
  status?: string;
}

export interface TaskWithSubtasksInput extends TaskInput {
  subtasks?: SubtaskInput[];
}

export interface ExpenseInput {
  user_id: string;
  task_id?: string;
  amount: number;
  currency?: string;
  category?: string;
  is_budget?: boolean;
  remark?: string;
  spent_at?: string;
}

export interface NoteInput {
  user_id: string;
  task_id?: string;
  title: string;
  content: string;
  summary?: string;
  tags?: string[];
}

export interface KnowledgeItemInput {
  user_id: string;
  item_type: string;
  title?: string;
  content?: string;
  summary?: string;
  tags?: string[];
  notes?: string;
  is_starred?: boolean;
  // 链接专属
  url?: string;
  site_name?: string;
  cover_url?: string;
  favicon_url?: string;
  // 截图专属
  image_url?: string;
  thumbnail_url?: string;
  ocr_text?: string;
  // 高亮专属
  source_title?: string;
  source_url?: string;
  source_author?: string;
  // 总结专属
  summary_month?: string;
  ai_metadata?: any;
}

export interface PaginationOptions {
  skip?: number;
  take?: number;
  cursor?: string;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  hasMore: boolean;
  nextCursor?: string;
}

export type TransactionClient = Omit<PrismaClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'>;

class DatabaseStorage {
  // ========== 任务 ==========

  async addTask(task: TaskInput) {
    return await prisma.task.create({
      data: {
        user_id: task.user_id,
        title: task.title,
        description: task.description,
        priority: task.priority || 2,
        status: task.status || 'todo',
        due_date: task.due_date ? new Date(task.due_date) : null,
        raw_text: task.raw_text,
        parent_id: task.parent_id,
        ai_metadata: task.ai_metadata,
      },
    });
  }

  /**
   * 在事务中创建任务（支持子任务）
   */
  async addTaskWithSubtasks(task: TaskWithSubtasksInput, tx?: TransactionClient) {
    const client = tx || prisma;
    
    return await client.task.create({
      data: {
        user_id: task.user_id,
        title: task.title,
        description: task.description,
        priority: task.priority || 2,
        status: task.status || 'todo',
        due_date: task.due_date ? new Date(task.due_date) : null,
        raw_text: task.raw_text,
        parent_id: task.parent_id,
        ai_metadata: task.ai_metadata,
      },
    });
  }

  /**
   * 在事务中批量创建子任务
   */
  async addSubtasks(
    parentId: string,
    userId: string,
    subtasks: SubtaskInput[],
    dueDate: string | undefined,
    tx?: TransactionClient
  ) {
    const client = tx || prisma;
    
    if (!subtasks || subtasks.length === 0) return [];
    
    return await client.task.createMany({
      data: subtasks.map(subtask => ({
        user_id: userId,
        parent_id: parentId,
        title: subtask.title,
        priority: 2,
        status: subtask.status || 'todo',
        due_date: dueDate ? new Date(dueDate) : null,
      })),
    });
  }

  async getTasks(userId: string, options: PaginationOptions = {}) {
    const { skip = 0, take = 50, cursor } = options;

    const where = { user_id: userId };

    const [tasks, total] = await Promise.all([
      prisma.task.findMany({
        where,
        skip: cursor ? skip + 1 : skip,
        take: cursor ? take + 1 : take,
        cursor: cursor ? { task_id: cursor } : undefined,
        orderBy: { created_at: 'desc' },
      }),
      prisma.task.count({ where }),
    ]);

    const hasMore = tasks.length > take;
    const data = hasMore ? tasks.slice(0, -1) : tasks;
    const nextCursor = hasMore && data.length > 0 ? data[data.length - 1].task_id : undefined;

    return { data, total, hasMore, nextCursor };
  }

  async getTaskById(taskId: string) {
    return await prisma.task.findUnique({
      where: { task_id: taskId },
    });
  }

  async updateTask(taskId: string, data: Partial<TaskInput>) {
    return await prisma.task.update({
      where: { task_id: taskId },
      data: {
        ...data,
        due_date: data.due_date ? new Date(data.due_date) : undefined,
      },
    });
  }

  async getTaskWithSubtasks(taskId: string) {
    return await prisma.task.findUnique({
      where: { task_id: taskId },
      include: {
        subtasks: true,
      },
    });
  }

  /**
   * 删除任务（事务：级联删除关联数据）
   */
  async deleteTaskWithRelations(taskId: string, userId: string) {
    return await prisma.$transaction(async (tx) => {
      const task = await tx.task.findUnique({
        where: { task_id: taskId },
      });

      if (!task) {
        throw new Error('Task not found');
      }

      if (task.user_id !== userId) {
        throw new Error('Unauthorized');
      }

      await tx.expense.deleteMany({
        where: { task_id: taskId },
      });

      await tx.note.deleteMany({
        where: { task_id: taskId },
      });

      const subtasks = await tx.task.findMany({
        where: { parent_id: taskId },
        select: { task_id: true },
      });

      if (subtasks.length > 0) {
        const subtaskIds = subtasks.map(s => s.task_id);
        
        await tx.expense.deleteMany({
          where: { task_id: { in: subtaskIds } },
        });
        
        await tx.note.deleteMany({
          where: { task_id: { in: subtaskIds } },
        });
        
        await tx.task.deleteMany({
          where: { parent_id: taskId },
        });
      }

      await tx.task.delete({
        where: { task_id: taskId },
      });

      return task;
    });
  }

  async deleteTask(taskId: string) {
    return await prisma.task.delete({
      where: { task_id: taskId },
    });
  }

  // ========== 费用 ==========

  async addExpense(expense: ExpenseInput) {
    return await prisma.expense.create({
      data: {
        user_id: expense.user_id,
        task_id: expense.task_id,
        amount: expense.amount,
        currency: expense.currency || '¥',
        category: expense.category || '其他',
        is_budget: expense.is_budget || false,
        remark: expense.remark,
        spent_at: expense.spent_at ? new Date(expense.spent_at) : new Date(),
      },
    });
  }

  async getExpenses(userId: string, options: PaginationOptions = {}) {
    const { skip = 0, take = 50, cursor } = options;

    const where = { user_id: userId };

    const [expenses, total] = await Promise.all([
      prisma.expense.findMany({
        where,
        skip: cursor ? skip + 1 : skip,
        take: cursor ? take + 1 : take,
        cursor: cursor ? { expense_id: cursor } : undefined,
        orderBy: { spent_at: 'desc' },
      }),
      prisma.expense.count({ where }),
    ]);

    const hasMore = expenses.length > take;
    const data = hasMore ? expenses.slice(0, -1) : expenses;
    const nextCursor = hasMore && data.length > 0 ? data[data.length - 1].expense_id : undefined;

    return { data, total, hasMore, nextCursor };
  }

  // ========== 笔记 ==========

  async addNote(note: NoteInput) {
    return await prisma.note.create({
      data: {
        user_id: note.user_id,
        task_id: note.task_id,
        title: note.title,
        content: note.content,
        summary: note.summary,
        tags: note.tags || [],
      },
    });
  }

  async getNotes(userId: string, options: PaginationOptions = {}) {
    const { skip = 0, take = 50, cursor } = options;

    const where = { user_id: userId };

    const [notes, total] = await Promise.all([
      prisma.note.findMany({
        where,
        skip: cursor ? skip + 1 : skip,
        take: cursor ? take + 1 : take,
        cursor: cursor ? { note_id: cursor } : undefined,
        orderBy: { created_at: 'desc' },
      }),
      prisma.note.count({ where }),
    ]);

    const hasMore = notes.length > take;
    const data = hasMore ? notes.slice(0, -1) : notes;
    const nextCursor = hasMore && data.length > 0 ? data[data.length - 1].note_id : undefined;

    return { data, total, hasMore, nextCursor };
  }

  // ========== 会话 ==========

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async createSession(userId: string, pendingData: any, sessionId?: string) {
    const sid = sessionId || crypto.randomUUID();
    return await prisma.aISession.upsert({
      where: { session_id: sid },
      update: {
        pending_data: pendingData,
        expires_at: new Date(Date.now() + 30 * 60 * 1000),
      },
      create: {
        session_id: sid,
        user_id: userId,
        pending_data: pendingData,
        expires_at: new Date(Date.now() + 30 * 60 * 1000),
      },
    });
  }

  async getSession(sessionId: string) {
    return await prisma.aISession.findUnique({
      where: { session_id: sessionId },
    });
  }

  async deleteSession(sessionId: string) {
    return await prisma.aISession.delete({
      where: { session_id: sessionId },
    });
  }

  // ========== 知识条目 ==========

  async addKnowledgeItem(item: KnowledgeItemInput) {
    return await prisma.knowledgeItem.create({
      data: {
        user_id: item.user_id,
        item_type: item.item_type,
        title: item.title,
        content: item.content,
        summary: item.summary,
        tags: item.tags || [],
        notes: item.notes,
        is_starred: item.is_starred || false,
        url: item.url,
        site_name: item.site_name,
        cover_url: item.cover_url,
        favicon_url: item.favicon_url,
        image_url: item.image_url,
        thumbnail_url: item.thumbnail_url,
        ocr_text: item.ocr_text,
        source_title: item.source_title,
        source_url: item.source_url,
        source_author: item.source_author,
        summary_month: item.summary_month,
        ai_metadata: item.ai_metadata,
      },
    });
  }

  async getKnowledgeItems(userId: string, options: PaginationOptions & { item_type?: string } = {}) {
    const { skip = 0, take = 50, cursor, item_type } = options;

    const where: any = { user_id: userId };
    if (item_type) {
      where.item_type = item_type;
    }

    const [items, total] = await Promise.all([
      prisma.knowledgeItem.findMany({
        where,
        skip: cursor ? skip + 1 : skip,
        take: cursor ? take + 1 : take,
        cursor: cursor ? { item_id: cursor } : undefined,
        orderBy: { created_at: 'desc' },
      }),
      prisma.knowledgeItem.count({ where }),
    ]);

    const hasMore = items.length > take;
    const data = hasMore ? items.slice(0, -1) : items;
    const nextCursor = hasMore && data.length > 0 ? data[data.length - 1].item_id : undefined;

    return { data, total, hasMore, nextCursor };
  }

  async getKnowledgeItemById(itemId: string) {
    return await prisma.knowledgeItem.findUnique({
      where: { item_id: itemId },
    });
  }

  async updateKnowledgeItem(itemId: string, data: Partial<KnowledgeItemInput>) {
    return await prisma.knowledgeItem.update({
      where: { item_id: itemId },
      data,
    });
  }

  async deleteKnowledgeItem(itemId: string) {
    return await prisma.knowledgeItem.delete({
      where: { item_id: itemId },
    });
  }

  async getKnowledgeSummaryByMonth(userId: string, month: string) {
    return await prisma.knowledgeItem.findFirst({
      where: {
        user_id: userId,
        item_type: 'summary',
        summary_month: month,
      },
    });
  }
}

export const storage = new DatabaseStorage();

// [@MODULE: SHARED_STORAGE_END]
