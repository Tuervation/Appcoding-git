/**
 * Prisma Client Mock
 * 用于测试时模拟数据库操作
 */

export const mockPrismaClient = {
  user: {
    create: jest.fn(),
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    findMany: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  task: {
    create: jest.fn(),
    findUnique: jest.fn(),
    findMany: jest.fn(),
    findFirst: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    deleteMany: jest.fn(),
    createMany: jest.fn(),
  },
  expense: {
    create: jest.fn(),
    findUnique: jest.fn(),
    findMany: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    deleteMany: jest.fn(),
  },
  note: {
    create: jest.fn(),
    findUnique: jest.fn(),
    findMany: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    deleteMany: jest.fn(),
  },
  aISession: {
    create: jest.fn(),
    findUnique: jest.fn(),
    delete: jest.fn(),
  },
  $transaction: jest.fn((fn) => fn(mockPrismaClient)),
  $connect: jest.fn(),
  $disconnect: jest.fn(),
};

// 重置所有 Mock
export const resetAllMocks = () => {
  Object.values(mockPrismaClient.user).forEach(fn => fn.mockReset());
  Object.values(mockPrismaClient.task).forEach(fn => fn.mockReset());
  Object.values(mockPrismaClient.expense).forEach(fn => fn.mockReset());
  Object.values(mockPrismaClient.note).forEach(fn => fn.mockReset());
  Object.values(mockPrismaClient.aISession).forEach(fn => fn.mockReset());
  mockPrismaClient.$transaction.mockReset();
  mockPrismaClient.$transaction.mockImplementation((fn) => fn(mockPrismaClient));
};

export default mockPrismaClient;
