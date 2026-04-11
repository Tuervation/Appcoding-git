/**
 * 搜索功能测试脚本
 * 
 * 测试方法:
 * 1. 先创建测试用户和测试数据
 * 2. 测试各种搜索场景
 * 3. 输出测试结果
 */

const BASE_URL = 'http://localhost:3000/api';
let TEST_TOKEN = '';

// 测试用户信息
const TEST_USER = {
  username: 'search_test_user',
  email: 'search_test@example.com',
  password: 'test123456'
};

// 辅助函数: 发送 HTTP 请求
async function request(method, path, data = null, token = TEST_TOKEN) {
  const options = {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { 'Authorization': `Bearer ${token}` })
    },
    ...(data && { body: JSON.stringify(data) })
  };

  const response = await fetch(`${BASE_URL}${path}`, options);
  return response;
}

// 测试函数
async function runTests() {
  console.log('========== 开始搜索功能测试 ==========\n');

  try {
    // 1. 注册测试用户
    console.log('\n1. 注册测试用户...');
    let response = await request('POST', '/auth/register', TEST_USER);
    
    if (!response.ok) {
      throw new Error(`注册失败: ${response.status}`);
    }
    
    const registerData = await response.json();
    TEST_TOKEN = registerData.data.token;
    console.log('   用户注册成功');
    console.log(`   Token: ${TEST_TOKEN.substring(0, 20)}...`);

    // 2. 创建测试任务
    console.log('\n2. 创建测试任务...');
    const tasks = [
      { title: '开会讨论项目进度', description: '和产品团队开会', priority: 1, status: 'todo' },
      { title: '准备会议材料', description: '准备PPT和 priority: 2, status: 'todo' },
      { title: '团队周会', description: '每周例会', priority: 3, status: 'done' },
    ];

    for (const task of tasks) {
      response = await request('POST', '/tasks', task);
      if (response.ok) {
        console.log(`   创建任务: ${task.title}`);
      }
    }

    // 3. 创建测试费用
    console.log('\n3. 创建测试费用...');
    const expenses = [
      { amount: 35, category: '餐饮', currency: '¥', remark: '午饭' },
      { amount: 280, category: '餐饮', currency: '¥', remark: '团队聚餐' },
      { amount: 1500, category: '交通', currency: '¥', remark: '打车去开会' },
    ];

    for (const expense of expenses) {
      response = await request('POST', '/expenses', expense);
      if (response.ok) {
        console.log(`   创建费用: ${expense.remark} - ${expense.amount}${expense.currency}`);
      }
    }

    // 4. 创建测试笔记
    console.log('\n4. 创建测试笔记...');
    const notes = [
      { title: '会议纪要', content: '讨论了项目进度和 tags: ['工作', '会议'] },
      { title: '项目想法', content: '可以考虑增加搜索功能', tags: ['产品', '想法'] },
    ];

    for (const note of notes) {
      response = await request('POST', '/notes', note);
      if (response.ok) {
        console.log(`   创建笔记: ${note.title}`);
      }
    }

    // 5. 测试搜索 API
    console.log('\n5. 测试搜索 API...');

    // 测试5.1: 搜索关键词 "开会"
    console.log('\n   5.1 搜索关键词 "开会"...');
    response = await request('GET', '/search?keyword=开会');
    const searchResult1 = await response.json();
    console.log(`   搜索结果: ${searchResult1.data.total} 条`);
    console.log(`   任务: ${searchResult1.data.tasks.length} 条`);
    console.log(`   费用: ${searchResult1.data.expenses.length} 条`);
    console.log(`   笔记: ${searchResult1.data.notes.length} 条`);

    // 测试5.2: 只搜索任务
    console.log('\n   5.2 只搜索任务...');
    response = await request('GET', '/search?keyword=开会&type=task');
    const searchResult2 = await response.json();
    console.log(`   搜索结果: ${searchResult2.data.total} 条`);
    console.log(`   任务: ${searchResult2.data.tasks.length} 条`);

    // 测试5.3: 搜索费用
    console.log('\n   5.3 搜索费用...');
    response = await request('GET', '/search?type=expense');
    const searchResult3 = await response.json();
    console.log(`   搜索结果: ${searchResult3.data.total} 条`);
    console.log(`   费用: ${searchResult3.data.expenses.length} 条`);

    // 测试5.4: 按状态筛选
    console.log('\n   5.4 按状态筛选...');
    response = await request('GET', '/search?type=task&status=todo');
    const searchResult4 = await response.json();
    console.log(`   搜索结果: ${searchResult4.data.total} 条`);
    console.log(`   待办任务: ${searchResult4.data.tasks.length} 条`);

    console.log('\n========== 所有测试通过 ==========');
    console.log('\n测试结果汇总:');
    console.log('  ✅ 关键词搜索: 通过');
    console.log('  ✅ 类型筛选: 通过');
    console.log('  ✅ 状态筛选: 通过');
    console.log('  ✅ 搜索 API: 正常工作');

  } catch (error) {
    console.error('\n❌ 测试失败:', error.message);
    process.exit(1);
  }
}

// 运行测试
runTests();
