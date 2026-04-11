/**
 * SMS Service - 短信服务
 * 处理验证码发送和验证
 */

import { prisma } from '../shared/storage';
import { log } from '../utils/logger';
import crypto from 'crypto';

// 验证码长度
const CODE_LENGTH = 6;
// 验证码有效期（分钟）
const CODE_EXPIRY_MINUTES = 5;

/**
 * 生成6位数字验证码
 */
function generateCode(): string {
  return crypto.randomInt(100000, 999999).toString();
}

/**
 * 发送验证码
 * @param phone 手机号
 * @returns 是否发送成功，以及是否为新用户
 */
export async function sendSmsCode(phone: string): Promise<{ success: boolean; isNewUser: boolean; error?: string }> {
  try {
    // 检查是否已存在该手机号的用户
    const existingUser = await prisma.user.findUnique({
      where: { phone },
    });

    const isNewUser = !existingUser;

    // 生成验证码
    const code = generateCode();
    const expiresAt = new Date(Date.now() + CODE_EXPIRY_MINUTES * 60 * 1000);

    // 删除该手机号之前的验证码
    await prisma.smsCode.deleteMany({
      where: { phone },
    });

    // 存储新验证码
    await prisma.smsCode.create({
      data: {
        phone,
        code,
        expires_at: expiresAt,
      },
    });

    // TODO: 调用真实短信服务商发送短信
    // 目前为开发环境，打印验证码到日志
    log.info('SMS', 'SEND_CODE', 'Verification code sent', {
      phone: phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2'),
      code,
      expiresAt: expiresAt.toISOString(),
    });

    // 模拟短信发送（实际部署时替换为真实短信服务商）
    // eslint-disable-next-line no-console
    console.log(`[SMS Mock] 验证码: ${code}`);

    return { success: true, isNewUser };

  } catch (error) {
    log.error('SMS', 'SEND_CODE', 'Failed to send SMS', error as Error, { phone });
    return { success: false, isNewUser: false, error: '发送失败，请稍后重试' };
  }
}

/**
 * 验证验证码
 * @param phone 手机号
 * @param code 用户输入的验证码
 * @returns 验证结果和用户信息
 */
export async function verifySmsCode(
  phone: string,
  code: string
): Promise<{
  success: boolean;
  user?: {
    user_id: string;
    username: string;
    email?: string | null;
    phone?: string | null;
    password_set: boolean;
  };
  token?: string;
  isNewUser: boolean;
  error?: string;
}> {
  try {
    // 查找最新的未过期的验证码
    const smsCode = await prisma.smsCode.findFirst({
      where: {
        phone,
        expires_at: { gt: new Date() },
      },
      orderBy: { created_at: 'desc' },
    });

    if (!smsCode) {
      return { success: false, isNewUser: false, error: '验证码已过期，请重新获取' };
    }

    if (smsCode.code !== code) {
      log.warn('SMS', 'VERIFY_CODE', 'Invalid code', { phone });
      return { success: false, isNewUser: false, error: '验证码错误' };
    }

    // 验证成功后删除验证码
    await prisma.smsCode.delete({
      where: { id: smsCode.id },
    });

    // 查找或创建用户
    let user = await prisma.user.findUnique({
      where: { phone },
    });

    const isNewUser = !user;

    if (!user) {
      // 自动创建用户，用户名格式：用户+手机号后4位
      const generatedUsername = `用户${phone.slice(-4)}`;
      user = await prisma.user.create({
        data: {
          phone,
          username: generatedUsername,
          password_set: false,
        },
      });
      log.info('AUTH', 'AUTO_REGISTER', 'User auto-registered via phone', {
        userId: user.user_id,
        phone,
        username: generatedUsername,
      });
    }

    // 生成 JWT token
    const { config } = await import('../config');
    const jwt = (await import('jsonwebtoken')).default;
    const token = jwt.sign({ user_id: user.user_id }, config.jwt.secret, { expiresIn: '7d' });

    return {
      success: true,
      user: {
        user_id: user.user_id,
        username: user.username,
        email: user.email,
        phone: user.phone,
        password_set: user.password_set || false,
      },
      token,
      isNewUser,
    };

  } catch (error) {
    log.error('SMS', 'VERIFY_CODE', 'Verification failed', error as Error, { phone });
    return { success: false, isNewUser: false, error: '验证失败，请稍后重试' };
  }
}

export default { sendSmsCode, verifySmsCode };
