/**
 * [@MODULE: SERVER_START]
 * ValueOS 后端服务入口
 */

import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server } from 'socket.io';
import swaggerUi from 'swagger-ui-express';

import taskRoutes from './routes/taskRoutes';
import expenseRoutes from './routes/expenseRoutes';
import noteRoutes from './routes/noteRoutes';
import knowledgeRoutes from './routes/knowledgeRoutes';
import ingestRoutes from './routes/ingestRoutes';
import authRoutes from './routes/authRoutes';
import searchRoutes from './routes/searchRoutes';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { requestLogger } from './middleware/requestLogger';
import { swaggerSpec } from './config/swagger';
import { log } from './utils/logger';
import { config } from './config';

const app = express();
const httpServer = createServer(app);

// CORS 配置
const io = new Server(httpServer, {
  cors: {
    origin: config.cors.origins,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

// [@SUBMODULE: MIDDLEWARE]
app.use(cors({
  origin: config.cors.origins,
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// 请求日志
app.use(requestLogger);

// [@SUBMODULE: SWAGGER]
/**
 * @openapi
 * /api-docs:
 *   get:
 *     tags:
 *       - Documentation
 *     summary: API 文档
 *     description: Swagger API 文档界面
 *     responses:
 *       200:
 *         description: Swagger UI HTML
 */
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customCss: '.swagger-ui .topbar { display: none }',
  customSiteTitle: 'ValueOS API 文档',
}));

// Swagger JSON 端点
app.get('/api-docs.json', (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.send(swaggerSpec);
});

// [@SUBMODULE: ROUTES]
app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/notes', noteRoutes);
app.use('/api/knowledge', knowledgeRoutes);
app.use('/api/ingest', ingestRoutes);
app.use('/api/search', searchRoutes);

// [@SUBMODULE: HEALTH_CHECK]
/**
 * @openapi
 * /api/health:
 *   get:
 *     tags:
 *       - Health
 *     summary: 健康检查
 *     description: 检查服务是否正常运行
 *     responses:
 *       200:
 *         description: 服务正常
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: ok
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 */
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// [@SUBMODULE: ERROR_HANDLING]
app.use(notFoundHandler);
app.use(errorHandler);

// [@SUBMODULE: SOCKET_IO]
// 导出 io 供其他模块使用
export { io };

// [@SUBMODULE: SERVER_START]
const PORT = config.mode.port;

httpServer.listen(PORT, () => {
  log.info('SYSTEM', 'STARTUP', `ValueOS Backend starting on port ${PORT}`);
  log.info('SYSTEM', 'CONFIG', 'Environment configuration', {
    nodeEnv: config.mode.env,
    useMock: config.mode.mock,
    useLocalStt: config.stt.useLocal,
  });
  console.log(`🚀 ValueOS Backend running on http://localhost:${PORT}`);
  console.log(`📚 API Documentation: http://localhost:${PORT}/api-docs`);
  console.log(`📋 API Endpoints:`);
  console.log(`   - GET  /api/health`);
  console.log(`   - POST /api/auth/register`);
  console.log(`   - POST /api/auth/login`);
  console.log(`   - POST /api/ingest`);
  console.log(`   - GET  /api/tasks`);
  console.log(`   - POST /api/tasks`);
  console.log(`   - GET  /api/expenses`);
  console.log(`   - GET  /api/notes`);
  console.log(`   - GET  /api/search`);
  console.log(`📁 Log files: ./logs/`);
});

// [@MODULE: SERVER_END]
