/**
 * [@MODULE: SWAGGER_CONFIG_START]
 * Swagger API 文档配置
 */

import swaggerJsdoc from 'swagger-jsdoc';

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'ValueOS API',
      version: '1.0.0',
      description: 'ValueOS 个人价值管理系统 API 文档\n\n## 功能模块\n\n- **认证模块**: 用户注册、登录、Token 管理\n- **任务模块**: 任务/日程的 CRUD 操作\n- **费用模块**: 费用记录管理\n- **笔记模块**: 知识库笔记管理\n- **智能录入**: AI 驱动的语音/文本智能解析\n- **搜索模块**: 跨类型数据搜索\n\n## 认证方式\n\n所有 API（除认证接口外）需要在请求头中携带 JWT Token：\n\n```\nAuthorization: Bearer <your_token>\n```',
      contact: {
        name: 'ValueOS Team',
      },
      license: {
        name: 'MIT',
        url: 'https://opensource.org/licenses/MIT',
      },
    },
    servers: [
      {
        url: 'http://localhost:3000/api',
        description: '开发服务器',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'JWT 认证 Token',
        },
      },
      schemas: {
        User: {
          type: 'object',
          properties: {
            user_id: {
              type: 'string',
              format: 'uuid',
              description: '用户 ID',
            },
            username: {
              type: 'string',
              description: '用户名',
            },
            email: {
              type: 'string',
              format: 'email',
              description: '邮箱',
            },
            created_at: {
              type: 'string',
              format: 'date-time',
              description: '创建时间',
            },
          },
        },
        Task: {
          type: 'object',
          properties: {
            task_id: {
              type: 'string',
              format: 'uuid',
              description: '任务 ID',
            },
            user_id: {
              type: 'string',
              format: 'uuid',
              description: '用户 ID',
            },
            parent_id: {
              type: 'string',
              format: 'uuid',
              nullable: true,
              description: '父任务 ID（子任务时）',
            },
            title: {
              type: 'string',
              description: '任务标题',
            },
            description: {
              type: 'string',
              nullable: true,
              description: '任务描述',
            },
            priority: {
              type: 'integer',
              enum: [1, 2, 3],
              description: '优先级：1=高, 2=中, 3=低',
            },
            status: {
              type: 'string',
              enum: ['todo', 'in_progress', 'done', 'archived'],
              description: '任务状态',
            },
            due_date: {
              type: 'string',
              format: 'date-time',
              nullable: true,
              description: '截止日期',
            },
            created_at: {
              type: 'string',
              format: 'date-time',
              description: '创建时间',
            },
            updated_at: {
              type: 'string',
              format: 'date-time',
              description: '更新时间',
            },
          },
        },
        Expense: {
          type: 'object',
          properties: {
            expense_id: {
              type: 'string',
              format: 'uuid',
              description: '费用 ID',
            },
            user_id: {
              type: 'string',
              format: 'uuid',
              description: '用户 ID',
            },
            amount: {
              type: 'number',
              description: '金额',
            },
            currency: {
              type: 'string',
              description: '货币符号',
              example: '¥',
            },
            category: {
              type: 'string',
              description: '分类',
              example: '餐饮',
            },
            remark: {
              type: 'string',
              nullable: true,
              description: '备注',
            },
            spent_at: {
              type: 'string',
              format: 'date-time',
              description: '消费时间',
            },
            created_at: {
              type: 'string',
              format: 'date-time',
              description: '创建时间',
            },
          },
        },
        Note: {
          type: 'object',
          properties: {
            note_id: {
              type: 'string',
              format: 'uuid',
              description: '笔记 ID',
            },
            user_id: {
              type: 'string',
              format: 'uuid',
              description: '用户 ID',
            },
            title: {
              type: 'string',
              description: '笔记标题',
            },
            content: {
              type: 'string',
              description: '笔记内容',
            },
            tags: {
              type: 'array',
              items: {
                type: 'string',
              },
              description: '标签列表',
            },
            created_at: {
              type: 'string',
              format: 'date-time',
              description: '创建时间',
            },
          },
        },
        AIParseResult: {
          type: 'object',
          properties: {
            intent: {
              type: 'string',
              enum: ['TASK', 'EXPENSE', 'NOTE', 'SEARCH', 'UNKNOWN'],
              description: '识别意图',
            },
            action: {
              type: 'string',
              enum: ['CREATE', 'UPDATE', 'DELETE', 'QUERY', 'SEARCH'],
              description: '操作类型',
            },
            confidence_score: {
              type: 'number',
              minimum: 0,
              maximum: 1,
              description: '置信度',
            },
            data: {
              type: 'object',
              description: '解析数据',
            },
            need_confirmation: {
              type: 'boolean',
              description: '是否需要确认',
            },
          },
        },
        Error: {
          type: 'object',
          properties: {
            success: {
              type: 'boolean',
              example: false,
            },
            error: {
              type: 'object',
              properties: {
                code: {
                  type: 'string',
                  description: '错误代码',
                },
                message: {
                  type: 'string',
                  description: '错误消息',
                },
              },
            },
            timestamp: {
              type: 'string',
              format: 'date-time',
            },
          },
        },
        Success: {
          type: 'object',
          properties: {
            success: {
              type: 'boolean',
              example: true,
            },
            data: {
              type: 'object',
              description: '响应数据',
            },
            message: {
              type: 'string',
              description: '成功消息',
            },
            timestamp: {
              type: 'string',
              format: 'date-time',
            },
          },
        },
      },
    },
    tags: [
      {
        name: 'Auth',
        description: '认证相关接口',
      },
      {
        name: 'Tasks',
        description: '任务管理接口',
      },
      {
        name: 'Expenses',
        description: '费用管理接口',
      },
      {
        name: 'Notes',
        description: '笔记管理接口',
      },
      {
        name: 'Ingest',
        description: '智能录入接口',
      },
      {
        name: 'Search',
        description: '搜索接口',
      },
    ],
  },
  apis: ['./src/routes/*.ts'],
};

export const swaggerSpec = swaggerJsdoc(options);

// [@MODULE: SWAGGER_CONFIG_END]
