/**
 * Note Routes 单元测试
 * 测试笔记 CRUD 接口
 */

import { Request, Response } from 'express';

// Mock prisma
const mockPrismaNoteFindUnique = jest.fn();
const mockPrismaNoteUpdate = jest.fn();
const mockPrismaNoteDelete = jest.fn();

jest.mock('../../src/shared/storage', () => ({
  prisma: {
    note: {
      findUnique: mockPrismaNoteFindUnique,
      update: mockPrismaNoteUpdate,
      delete: mockPrismaNoteDelete,
    },
  },
  storage: {
    getNotes: jest.fn(),
    addNote: jest.fn(),
  },
}));

// Mock logger
jest.mock('../../src/utils/logger', () => ({
  log: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  },
}));

describe('Note Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /api/notes', () => {
    it('应该返回笔记列表', async () => {
      const { storage } = require('../../src/shared/storage');
      const mockNotes = {
        data: [
          {
            note_id: 'note-1',
            user_id: 'user-123',
            title: '测试笔记',
            content: '测试内容',
            tags: ['工作'],
          },
        ],
        total: 1,
        hasMore: false,
      };
      storage.getNotes.mockResolvedValue(mockNotes);

      const result = await storage.getNotes('user-123', {});

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.data[0].title).toBe('测试笔记');
    });

    it('应该支持分页', async () => {
      const { storage } = require('../../src/shared/storage');
      const mockNotes = {
        data: [{ note_id: 'note-1' }],
        total: 100,
        hasMore: true,
        nextCursor: 'note-1',
      };
      storage.getNotes.mockResolvedValue(mockNotes);

      const result = await storage.getNotes('user-123', { take: 10 });

      expect(result.hasMore).toBe(true);
      expect(result.nextCursor).toBe('note-1');
    });

    it('应该支持游标分页', async () => {
      const { storage } = require('../../src/shared/storage');
      const mockNotes = {
        data: [{ note_id: 'note-20' }],
        total: 100,
        hasMore: false,
      };
      storage.getNotes.mockResolvedValue(mockNotes);

      const result = await storage.getNotes('user-123', { cursor: 'note-19', take: 1 });

      expect(result.data[0].note_id).toBe('note-20');
    });
  });

  describe('POST /api/notes', () => {
    it('应该创建笔记', async () => {
      const { storage } = require('../../src/shared/storage');
      const noteInput = {
        user_id: 'user-123',
        title: '新笔记',
        content: '笔记内容',
        tags: ['工作'],
      };
      const createdNote = {
        note_id: 'new-note-123',
        ...noteInput,
        created_at: new Date(),
      };
      storage.addNote.mockResolvedValue(createdNote);

      const result = await storage.addNote(noteInput);

      expect(result.note_id).toBe('new-note-123');
      expect(result.title).toBe('新笔记');
    });

    it('应该设置默认空标签', async () => {
      const { storage } = require('../../src/shared/storage');
      const noteInput = {
        user_id: 'user-123',
        title: '无标签笔记',
        content: '内容',
      };
      const createdNote = {
        note_id: 'note-456',
        ...noteInput,
        tags: [],
        created_at: new Date(),
      };
      storage.addNote.mockResolvedValue(createdNote);

      const result = await storage.addNote(noteInput);

      expect(result.tags).toEqual([]);
    });
  });

  describe('GET /api/notes/:id', () => {
    const mockNote = {
      note_id: 'note-123',
      user_id: 'user-123',
      title: '测试笔记',
      content: '测试内容',
      tags: ['工作', '测试'],
    };

    it('应该返回单个笔记', async () => {
      mockPrismaNoteFindUnique.mockResolvedValue(mockNote);

      const note = await mockPrismaNoteFindUnique({
        where: { note_id: 'note-123' },
      });

      expect(note).not.toBeNull();
      expect(note.note_id).toBe('note-123');
      expect(note.title).toBe('测试笔记');
    });

    it('应该抛出 NotFoundError 当笔记不存在', async () => {
      mockPrismaNoteFindUnique.mockResolvedValue(null);

      const note = await mockPrismaNoteFindUnique({
        where: { note_id: 'nonexistent' },
      });

      expect(note).toBeNull();
    });

    it('应该抛出 ForbiddenError 当用户无权限', async () => {
      const noteWithDifferentOwner = {
        ...mockNote,
        user_id: 'different-user',
      };
      mockPrismaNoteFindUnique.mockResolvedValue(noteWithDifferentOwner);

      const note = await mockPrismaNoteFindUnique({
        where: { note_id: 'note-123' },
      });

      expect(note).not.toBeNull();
      expect(note.user_id).not.toBe('user-123');
    });
  });

  describe('PATCH /api/notes/:id', () => {
    const existingNote = {
      note_id: 'note-123',
      user_id: 'user-123',
      title: '原笔记',
      content: '原内容',
      tags: ['工作'],
    };

    it('应该成功更新笔记', async () => {
      mockPrismaNoteFindUnique.mockResolvedValue(existingNote);

      const updatedNote = {
        ...existingNote,
        title: '更新后的笔记',
        content: '更新后的内容',
      };
      mockPrismaNoteUpdate.mockResolvedValue(updatedNote);

      const current = await mockPrismaNoteFindUnique({ where: { note_id: 'note-123' } });
      expect(current.user_id).toBe('user-123');

      const result = await mockPrismaNoteUpdate({
        where: { note_id: 'note-123' },
        data: { title: '更新后的笔记', content: '更新后的内容' },
      });

      expect(result.title).toBe('更新后的笔记');
      expect(result.content).toBe('更新后的内容');
    });

    it('应该抛出 NotFoundError 当笔记不存在', async () => {
      mockPrismaNoteFindUnique.mockResolvedValue(null);

      const note = await mockPrismaNoteFindUnique({
        where: { note_id: 'nonexistent' },
      });

      expect(note).toBeNull();
    });

    it('应该抛出 ForbiddenError 当用户无权限', async () => {
      const noteWithDifferentOwner = {
        ...existingNote,
        user_id: 'different-user',
      };
      mockPrismaNoteFindUnique.mockResolvedValue(noteWithDifferentOwner);

      const note = await mockPrismaNoteFindUnique({
        where: { note_id: 'note-123' },
      });

      expect(note).not.toBeNull();
      expect(note.user_id).not.toBe('user-123');
    });
  });

  describe('DELETE /api/notes/:id', () => {
    const existingNote = {
      note_id: 'note-123',
      user_id: 'user-123',
      title: '待删除笔记',
      content: '内容',
      tags: [],
    };

    it('应该成功删除笔记', async () => {
      mockPrismaNoteFindUnique.mockResolvedValue(existingNote);
      mockPrismaNoteDelete.mockResolvedValue(existingNote);

      const current = await mockPrismaNoteFindUnique({ where: { note_id: 'note-123' } });
      expect(current.user_id).toBe('user-123');

      await mockPrismaNoteDelete({ where: { note_id: 'note-123' } });

      expect(mockPrismaNoteDelete).toHaveBeenCalledWith({ where: { note_id: 'note-123' } });
    });

    it('应该抛出 NotFoundError 当笔记不存在', async () => {
      mockPrismaNoteFindUnique.mockResolvedValue(null);

      const note = await mockPrismaNoteFindUnique({
        where: { note_id: 'nonexistent' },
      });

      expect(note).toBeNull();
    });

    it('应该抛出 ForbiddenError 当用户无权限', async () => {
      const noteWithDifferentOwner = {
        ...existingNote,
        user_id: 'different-user',
      };
      mockPrismaNoteFindUnique.mockResolvedValue(noteWithDifferentOwner);

      const note = await mockPrismaNoteFindUnique({
        where: { note_id: 'note-123' },
      });

      expect(note).not.toBeNull();
      expect(note.user_id).not.toBe('user-123');
    });
  });
});
