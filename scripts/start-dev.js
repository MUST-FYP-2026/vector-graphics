#!/usr/bin/env node

/**
 * 一键启动所有服务
 * 自动检测启动完成并中文提示
 *
 * 用法：
 *   node scripts/start-dev.js                    # dev 模式（前端热更新）
 *   node scripts/start-dev.js --prod             # 生产模式（前端已构建，秒起）
 *   node scripts/start-dev.js --prod --rebuild   # 生产模式，强制重新构建前端
 *   node scripts/start-dev.js --prod --no-build  # 生产模式，强制跳过构建（谨慎使用）
 */

const { spawn, execSync } = require('child_process');
const readline = require('readline');
const path = require('path');
const os = require('os');
const fs = require('fs');

const isWindows = os.platform() === 'win32';
const root = path.resolve(__dirname, '..');

// 命令行参数
const ARGS = new Set(process.argv.slice(2));
const isProd   = ARGS.has('--prod');
const forceBuild = ARGS.has('--rebuild');
const skipBuild  = ARGS.has('--no-build');

// 颜色
const C = {
  vectorizer: '\x1b[36m',  // 青
  esrgan:     '\x1b[35m',  // 品红
  backend:    '\x1b[32m',  // 绿
  frontend:   '\x1b[34m',  // 蓝
  system:     '\x1b[33m',  // 黄
  ok:         '\x1b[92m',  // 亮绿
  warn:       '\x1b[91m',  // 亮红
  reset:      '\x1b[0m',
};

// 每个服务的启动完成标志（检测到就认为启动成功）
const READY_MARKERS = {
  vectorizer: 'Application startup complete',
  esrgan:     'Application startup complete',
  backend:    'Started SvgPlatformApplication',
  frontend:   'Ready in',
};

// 启动状态
const status = {
  vectorizer: false,
  esrgan:     false,
  backend:    false,
  frontend:   false,
};

const SERVICE_NAMES = {
  vectorizer: '图片转 SVG 服务',
  esrgan:     '图片超分服务',
  backend:    '后端 API',
  frontend:   '前端页面',
};

const processes = [];

function log(name, msg) {
  const color = C[name] || C.system;
  const prefix = `${color}[${name}]${C.reset}`;
  const indent = ' '.repeat(12 - name.length);
  console.log(`${prefix}${indent}${msg}`);
}

function printReady(name) {
  const cnName = SERVICE_NAMES[name] || name;
  console.log(`${C.ok}✅ ${cnName} 启动完成${C.reset}`);
}

function printAllReady() {
  console.log('');
  console.log(`${C.ok}╔════════════════════════════════════════════════════════╗${C.reset}`);
  console.log(`${C.ok}║                                                        ║${C.reset}`);
  console.log(`${C.ok}║          🎉 全部服务已启动完成，可以开始使用 🎉        ║${C.reset}`);
  console.log(`${C.ok}║                                                        ║${C.reset}`);
  console.log(`${C.ok}╚════════════════════════════════════════════════════════╝${C.reset}`);
  console.log('');
  console.log(`${C.system}运行模式：${C.ok}${isProd ? '生产模式（前端已构建，无热更新）' : '开发模式（前端热更新）'}${C.reset}`);
  console.log('');
  console.log(`${C.system}访问地址：${C.reset}`);
  console.log(`  🌐 前端主页   ${C.ok}http://localhost:3000${C.reset}`);
  console.log(`  🔧 后端 API   ${C.ok}http://localhost:8080/swagger-ui.html${C.reset}`);
  console.log(`  🎨 图片转 SVG ${C.ok}http://localhost:8000/docs${C.reset}`);
  console.log(`  ✨ 图片超分   ${C.ok}http://localhost:8001/docs${C.reset}`);
  console.log('');
  if (isProd) {
    console.log(`${C.system}提示：改了前端代码后，用 ${C.ok}node scripts/start-dev.js --prod --rebuild${C.system} 重新构建${C.reset}`);
    console.log('');
  }
  console.log(`${C.system}按 Ctrl+C 关闭所有服务${C.reset}`);
  console.log('');
}

function checkAllReady() {
  const allReady = Object.values(status).every((v) => v === true);
  if (allReady) {
    printAllReady();
  }
}

function findVenvPython(serviceDir) {
  const subDirs = isWindows ? ['Scripts'] : ['bin'];
  const names = isWindows ? ['python.exe', 'python3.exe'] : ['python', 'python3'];
  for (const base of ['.venv', 'venv']) {
    for (const sub of subDirs) {
      for (const name of names) {
        const p = path.join(serviceDir, base, sub, name);
        if (fs.existsSync(p)) return p;
      }
    }
  }
  return isWindows ? 'python' : 'python3';
}

function checkDir(p, label) {
  if (!fs.existsSync(p)) {
    console.error(`[错误] ${label} 目录不存在: ${p}`);
    process.exit(1);
  }
}

function findJavaHome() {
  if (!isWindows) {
    const candidates = [
      '/Library/Java/JavaVirtualMachines/jdk-21.jdk/Contents/Home',
      '/Library/Java/JavaVirtualMachines/jdk-23.jdk/Contents/Home',
      '/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home',
    ];
    for (const c of candidates) {
      if (fs.existsSync(c)) return c;
    }
  }
  if (process.env.JAVA_HOME && fs.existsSync(process.env.JAVA_HOME)) {
    return process.env.JAVA_HOME;
  }
  if (!isWindows) {
    const fallback = '/opt/homebrew/opt/openjdk/libexec/openjdk.jdk/Contents/Home';
    if (fs.existsSync(fallback)) return fallback;
  }
  return undefined;
}

function checkMiddlewareRunning() {
  try {
    if (!isWindows) {
      const out = execSync('lsof -iTCP:3306 -sTCP:LISTEN -P -n', { stdio: 'pipe' }).toString();
      if (out.includes('3306')) return true;
    }
    const out = execSync('docker ps --filter name=vg-mysql --format "{{.Names}}"', {
      stdio: 'pipe',
      shell: isWindows,
    }).toString();
    return out.includes('vg-mysql');
  } catch {
    return false;
  }
}

/**
 * 判断是否需要重新 build
 * 优先级：--no-build > --rebuild > 自动判断（.next 不存在则 build）
 */
function needRebuildFrontend() {
  if (!isProd) return false;
  if (skipBuild) return false;
  if (forceBuild) return true;
  const nextDir = path.join(root, 'frontend', '.next');
  return !fs.existsSync(nextDir);
}

/**
 * 执行前端生产构建（阻塞直到完成）
 */
function buildFrontend() {
  return new Promise((resolve, reject) => {
    console.log('');
    log('system', '生产模式：开始构建前端（首次约 30 秒 ~ 2 分钟）...');
    console.log('');
    const child = spawn(
      isWindows ? 'npm.cmd' : 'npm',
      ['run', 'build'],
      {
        cwd: path.join(root, 'frontend'),
        stdio: 'inherit',
        shell: isWindows,
      }
    );
    child.on('exit', (code) => {
      if (code === 0) {
        console.log('');
        log('system', '✓ 前端构建完成');
        resolve();
      } else {
        reject(new Error(`前端构建失败，退出码 ${code}`));
      }
    });
    child.on('error', reject);
  });
}

function startService({ name, cwd, command, args, extraEnv = {} }) {
  log(name, `启动: ${path.basename(command)} ${args.join(' ')}`);

  const child = spawn(command, args, {
    cwd,
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: isWindows && (command.endsWith('.cmd') || command === 'npm'),
    env: { ...process.env, FORCE_COLOR: '1', ...extraEnv },
  });

  const marker = READY_MARKERS[name];

  function handleLine(line) {
    log(name, line);
    if (!status[name] && marker && line.includes(marker)) {
      status[name] = true;
      printReady(name);
      checkAllReady();
    }
  }

  const stdout = readline.createInterface({ input: child.stdout });
  const stderr = readline.createInterface({ input: child.stderr });

  stdout.on('line', handleLine);
  stderr.on('line', handleLine);

  child.on('exit', (code) => {
    log(name, `进程退出，code = ${code}`);
  });

  child.on('error', (err) => {
    log(name, `启动失败: ${err.message}`);
  });

  processes.push({ name, child });
  return child;
}

function shutdown(signal) {
  console.log('');
  log('system', `收到 ${signal}，正在关闭所有服务...`);

  for (const { name, child } of processes) {
    try {
      if (isWindows) {
        execSync(`taskkill /F /T /PID ${child.pid}`, { stdio: 'ignore' });
      } else {
        child.kill('SIGINT');
      }
      log('system', `已关闭 ${name}`);
    } catch {
      // 忽略
    }
  }

  setTimeout(() => process.exit(0), 1000);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

async function main() {
  checkDir(path.join(root, 'vectorizer'), 'vectorizer');
  checkDir(path.join(root, 'esrgan-service'), 'esrgan-service');
  checkDir(path.join(root, 'backend'), 'backend');
  checkDir(path.join(root, 'frontend'), 'frontend');

  if (!checkMiddlewareRunning()) {
    log('system', '⚠️  中间件未运行，尝试启动 Docker...');
    try {
      execSync('docker compose up -d', { cwd: root, stdio: 'inherit', shell: isWindows });
      log('system', '等待 MySQL 就绪（10 秒）...');
      await new Promise((r) => setTimeout(r, 10000));
    } catch (err) {
      log('system', '⚠️  Docker 启动失败，请手动执行: docker compose up -d');
    }
  } else {
    log('system', '✓ 中间件（MySQL / Redis / RabbitMQ）已就绪');
  }

  // 生产模式：先构建前端
  if (needRebuildFrontend()) {
    await buildFrontend();
  } else if (isProd) {
    log('system', '生产模式：复用已有构建产物（如需重新构建，加 --rebuild）');
  }

  console.log('');
  log('system', `正在启动所有服务（${isProd ? '生产模式' : '开发模式'}），首次启动可能需要 30-60 秒...`);
  console.log('');

  startService({
    name: 'vectorizer',
    cwd: path.join(root, 'vectorizer'),
    command: findVenvPython(path.join(root, 'vectorizer')),
    args: ['-m', 'uvicorn', 'app.main:app', '--reload', '--port', '8000'],
  });

  const esrganDir = path.join(root, 'esrgan-service');
  const esrganPython = findVenvPython(esrganDir);
  if (fs.existsSync(path.join(esrganDir, '.venv')) || fs.existsSync(path.join(esrganDir, 'venv'))) {
    startService({
      name: 'esrgan',
      cwd: esrganDir,
      command: esrganPython,
      args: ['-m', 'uvicorn', 'app.main:app', '--reload', '--port', '8001'],
    });
  } else {
    log('esrgan', '未检测到虚拟环境 (.venv)，跳过本地超分服务启动');
    status.esrgan = true;
  }

  const javaHome = findJavaHome();
  startService({
    name: 'backend',
    cwd: path.join(root, 'backend'),
    command: isWindows ? '.\\mvnw.cmd' : './mvnw',
    args: ['spring-boot:run'],
    // 环境变量显式覆盖 RabbitMQ 配置（优先级 > yml）
    // 原因：macOS 下 localhost 可能解析到 IPv6 (::1)，连到错误的 broker
    extraEnv: {
      ...(javaHome ? {
        JAVA_HOME: javaHome,
        PATH: `${path.join(javaHome, 'bin')}${path.delimiter}${process.env.PATH || ''}`,
      } : {}),
      SPRING_RABBITMQ_HOST: '127.0.0.1',
      SPRING_RABBITMQ_PORT: '5672',
      SPRING_RABBITMQ_USERNAME: 'vg',
      SPRING_RABBITMQ_PASSWORD: 'vg123456',
      SPRING_RABBITMQ_VIRTUAL_HOST: '/',
    },
  });

  startService({
    name: 'frontend',
    cwd: path.join(root, 'frontend'),
    command: isWindows ? 'npm.cmd' : 'npm',
    args: isProd ? ['start'] : ['run', 'dev'],
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});