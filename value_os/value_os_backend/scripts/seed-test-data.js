/**
 * 种子数据脚本 - 为测试创建示例数据
 * 用法: node scripts/seed-test-data.js
 */

const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

// 测试用户 ID（如果已存在）
const TEST_USER_ID = '550e8400-e29b-41d4-a716-446655440000';

async function getOrCreateTestUser() {
    const email = 'admin@example.com';
    const password = '1234';
    const username = 'admin';

    try {
        // 检查用户是否已存在
        let user = await prisma.user.findUnique({
            where: { email },
        });

        if (user) {
            console.log('使用现有用户:', user.email, 'user_id:', user.user_id);
            return user;
        }

        // 创建新用户
        const hashedPassword = await bcrypt.hash(password, 10);

        user = await prisma.user.create({
            data: {
                email,
                username,
                password: hashedPassword,
            },
        });

        console.log('创建新用户:', user.email, 'user_id:', user.user_id);
        return user;
    } catch (error) {
        console.error('用户操作失败:', error);
        throw error;
    }
}

async function seedTasks(userId) {
    console.log('\n--- 创建测试任务 ---');

    const tasks = [
        {
            user_id: userId,
            title: '项目启动会议',
            description: '与团队讨论项目需求和时间表，确定关键里程碑',
            priority: 1, // 高优先级
            status: 'todo',
            due_date: new Date('2026-04-07T10:00:00'),
            created_at: new Date(),
        },
        {
            user_id: userId,
            title: '客户方案设计',
            description: '完成客户定制化的设计方案，包括视觉设计和交互原型',
            priority: 2, // 中优先级
            status: 'todo',
            due_date: new Date('2026-04-07T14:00:00'),
            created_at: new Date(),
        },
        {
            user_id: userId,
            title: '代码审查',
            description: '审查前端团队的代码提交，确保代码质量和规范',
            priority: 3, // 低优先级
            status: 'todo',
            due_date: new Date('2026-04-07T19:00:00'),
            created_at: new Date(),
        },
        {
            user_id: userId,
            title: '产品演示准备',
            description: '准备下周的产品演示材料，包括 PPT 和演示环境',
            priority: 1,
            status: 'todo',
            due_date: new Date('2026-04-08T09:00:00'),
            created_at: new Date(),
        },
        {
            user_id: userId,
            title: '用户调研分析',
            description: '分析上周收集的用户反馈，整理成需求文档',
            priority: 2,
            status: 'todo',
            due_date: new Date('2026-04-08T14:30:00'),
            created_at: new Date(),
        },
        {
            user_id: userId,
            title: '技术分享会',
            description: '团队内部技术分享：现代前端性能优化实践',
            priority: 3,
            status: 'todo',
            due_date: new Date('2026-04-09T16:00:00'),
            created_at: new Date(),
        },
        {
            user_id: userId,
            title: 'App 发布准备',
            description: '准备下周的产品演示材料',
            priority: 1,
            status: 'done',
            due_date: new Date('2026-04-01T14:00:00'),
            created_at: new Date(),
        },
        {
            user_id: userId,
            title: '周报撰写',
            description: '总结本周工作进展和下周计划',
            priority: 2,
            status: 'todo',
            due_date: new Date('2026-04-10T18:00:00'),
            created_at: new Date(),
        },
    ];

    for (const task of tasks) {
        try {
            const created = await prisma.task.create({ data: task });
            console.log('  + 任务:', created.title, '(' + created.task_id + ')');
        } catch (error) {
            console.error('  x 任务创建失败:', task.title, error.message);
        }
    }
}

async function seedExpenses(userId) {
    console.log('\n--- 创建测试费用 ---');

    const expenses = [
        {
            user_id: userId,
            amount: 50.00,
            currency: '¥',
            category: '餐饮',
            remark: '星巴克咖啡',
            spent_at: new Date('2026-04-07T08:30:00'),
            created_at: new Date(),
        },
        {
            user_id: userId,
            amount: 80.00,
            currency: '¥',
            category: '交通',
            remark: '滴滴出行',
            spent_at: new Date('2026-04-07T09:15:00'),
            created_at: new Date(),
        },
        {
            user_id: userId,
            amount: 720.00,
            currency: '¥',
            category: '购物',
            remark: '京东超市',
            spent_at: new Date('2026-04-06T15:30:00'),
            created_at: new Date(),
        },
        {
            user_id: userId,
            amount: 320.00,
            currency: '¥',
            category: '餐饮',
            remark: '公司午餐',
            spent_at: new Date('2026-04-06T12:00:00'),
            created_at: new Date(),
        },
        {
            user_id: userId,
            amount: 1250.00,
            currency: '¥',
            category: '娱乐',
            remark: '电影票',
            spent_at: new Date('2026-04-05T20:00:00'),
            created_at: new Date(),
        },
        {
            user_id: userId,
            amount: 89.00,
            currency: '¥',
            category: '购物',
            remark: '便利店',
            spent_at: new Date('2026-04-04T18:30:00'),
            created_at: new Date(),
        },
        {
            user_id: userId,
            amount: 45.00,
            currency: '¥',
            category: '交通',
            remark: '地铁',
            spent_at: new Date('2026-04-03T08:00:00'),
            created_at: new Date(),
        },
        {
            user_id: userId,
            amount: 280.00,
            currency: '¥',
            category: '餐饮',
            remark: '朋友聚餐',
            spent_at: new Date('2026-04-02T19:00:00'),
            created_at: new Date(),
        },
    ];

    for (const expense of expenses) {
        try {
            const created = await prisma.expense.create({ data: expense });
            console.log('  + 费用:', created.category, '-', created.remark, '- ¥' + created.amount);
        } catch (error) {
            console.error('  x 费用创建失败:', expense.remark, error.message);
        }
    }
}

async function seedNotes(userId) {
    console.log('\n--- 创建测试笔记 ---');

    const notes = [
        {
            user_id: userId,
            title: '产品设计灵感：极简主义的力量',
            content: '探讨了如何通过减少视觉噪音来提升用户体验，建议采用更多留白和单一强调色。设计应该服务于功能，而不是喧宾夺主。在移动端设计中尤其重要，因为屏幕空间有限。',
            summary: 'AI 摘要：探讨了如何通过减少视觉噪音来提升用户体验，建议采用更多留白和单一强调色...',
            tags: ['灵感', '设计'],
            created_at: new Date('2026-04-05T10:00:00'),
        },
        {
            user_id: userId,
            title: 'Q2 产品规划会议纪要',
            content: '确定了三个核心方向：移动端优化、AI 功能集成、国际化支持。移动端优化包括性能提升和离线支持；AI 功能集成将聚焦智能分类和语音输入；国际化支持初步覆盖英语、日语和韩语市场。下周五前完成详细方案。',
            summary: 'AI 摘要：确定了三个核心方向：移动端优化、AI 功能集成、国际化支持，下周五前完成详细方案...',
            tags: ['会议', '规划'],
            created_at: new Date('2026-04-04T15:00:00'),
        },
        {
            user_id: userId,
            title: '深度阅读：现代前端性能优化实践',
            content: '文章详细介绍了 Core Web Vitals 的优化策略。LCP 优化建议采用下一代图片格式、预加载关键资源；FID 优化建议减少 JavaScript 执行时间、使用 Web Worker；CLS 优化建议预留媒体元素空间、避免动态插入内容。还讨论了使用 Suspense 和 Lazy Loading 进行代码分割的最佳实践。',
            summary: 'AI 摘要：文章详细介绍了 Core Web Vitals 的优化策略，包括 LCP 优化、FID 优化、CLS 优化...',
            tags: ['长文', '技术'],
            created_at: new Date('2026-04-02T20:00:00'),
        },
        {
            user_id: userId,
            title: 'AI 辅助编程工具对比',
            content: '对比了 GitHub Copilot、Cursor、Codeium 等工具的代码生成质量、上下文理解能力和响应速度。Copilot 在代码补全方面表现稳定，Cursor 在多人协作方面有优势，Codeium 则提供免费且无使用限制的体验。',
            summary: 'AI 摘要：对比了 GitHub Copilot、Cursor、Codeium 等工具的代码生成质量、上下文理解能力和响应速度...',
            tags: ['AI', '工具'],
            created_at: new Date('2026-04-01T14:00:00'),
        },
        {
            user_id: userId,
            title: '日本关西自由行攻略',
            content: '整理了京都、大阪、奈良的必去景点和美食推荐。京都推荐清水寺、伏见稻荷大社、�的山竹林；大阪推荐心斋桥、道顿堀、黑门市场；奈良推荐东大寺和奈良公园。美食包括怀石料理、章鱼小丸子、拉面等。',
            summary: 'AI 摘要：整理了京都、大阪、奈良的必去景点和美食推荐，包括清水寺、伏见稻荷大社、心斋桥购物...',
            tags: ['旅行', '攻略'],
            created_at: new Date('2026-03-28T09:00:00'),
        },
        {
            user_id: userId,
            title: '用户体验微交互设计',
            content: '分析了优秀产品中的微交互案例。加载动画应该给用户反馈和期待，而不是单纯等待；按钮反馈应该即时且明显；页面过渡应该自然流畅，引导用户注意力。微交互虽小，但能大大提升产品质感和用户满意度。',
            summary: 'AI 摘要：分析了优秀产品中的微交互案例，如加载动画、按钮反馈、页面过渡等细节设计...',
            tags: ['灵感', '设计'],
            created_at: new Date('2026-03-25T11:00:00'),
        },
        {
            user_id: userId,
            title: '技术评审会议记录：架构升级方案',
            content: '讨论了微服务拆分策略、数据库读写分离、缓存层优化等技术方案。决定先在小流量环境试点新的服务网格架构，观察性能指标后再全面推广。同时建立了专项技术债务追踪机制，每月评估一次。',
            summary: 'AI 摘要：讨论了微服务拆分策略、数据库读写分离、缓存层优化等技术方案...',
            tags: ['会议', '技术'],
            created_at: new Date('2026-03-22T14:00:00'),
        },
        {
            user_id: userId,
            title: '待整理：浏览器兼容性笔记',
            content: '记录了各浏览器对 CSS Grid、Flexbox、Custom Properties 等现代特性的支持情况。CSS Grid 在 IE11 需要使用 -ms- 前缀；Flexbox 在旧版 Safari 有一些已知的 bug；Custom Properties 得到了广泛支持，但需要注意的是 CSS 变量不能用在 @keyframes 中。',
            summary: 'AI 摘要：记录了各浏览器对 CSS Grid、Flexbox、Custom Properties 等现代特性的支持情况和 polyfill 方案...',
            tags: ['待归档', '技术'],
            created_at: new Date('2026-03-20T16:00:00'),
        },
    ];

    for (const note of notes) {
        try {
            const created = await prisma.note.create({ data: note });
            console.log('  + 笔记:', created.title);
        } catch (error) {
            console.error('  x 笔记创建失败:', note.title, error.message);
        }
    }
}

async function main() {
    console.log('========================================');
    console.log('  ValueOS 种子数据脚本');
    console.log('========================================');

    try {
        // 1. 创建/获取测试用户
        const user = await getOrCreateTestUser();

        // 2. 清除该用户的现有数据（可选，为了避免重复）
        console.log('\n清除现有测试数据...');
        await prisma.expense.deleteMany({ where: { user_id: user.user_id } });
        await prisma.task.deleteMany({ where: { user_id: user.user_id } });
        await prisma.note.deleteMany({ where: { user_id: user.user_id } });
        console.log('  已清除\n');

        // 3. 插入测试数据
        await seedTasks(user.user_id);
        await seedExpenses(user.user_id);
        await seedNotes(user.user_id);

        console.log('\n========================================');
        console.log('  种子数据创建完成!');
        console.log('========================================');
        console.log('\n登录信息:');
        console.log('  邮箱: admin@example.com');
        console.log('  密码: 1234');
        console.log('\n请使用上述账号登录前端进行测试。');

    } catch (error) {
        console.error('种子数据创建失败:', error);
    } finally {
        await prisma.$disconnect();
    }
}

main();
