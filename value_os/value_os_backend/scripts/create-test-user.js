/**
 * 创建测试用户脚本
 * 用法: node scripts/create-test-user.js
 */

const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function createTestUser() {
    const email = 'admin@example.com';
    const password = '1234';
    const username = 'admin';

    try {
        // 检查用户是否已存在
        const existingUser = await prisma.user.findUnique({
            where: { email },
        });

        if (existingUser) {
            console.log('用户已存在:', existingUser.email);
            console.log('user_id:', existingUser.user_id);
            return existingUser;
        }

        // 创建新用户
        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await prisma.user.create({
            data: {
                email,
                username,
                password: hashedPassword,
            },
        });

        console.log('测试用户创建成功!');
        console.log('email:', user.email);
        console.log('username:', user.username);
        console.log('user_id:', user.user_id);
        console.log('\n登录信息:');
        console.log('  邮箱:', email);
        console.log('  密码: 1234');

        return user;
    } catch (error) {
        console.error('创建用户失败:', error);
        throw error;
    } finally {
        await prisma.$disconnect();
    }
}

createTestUser();
