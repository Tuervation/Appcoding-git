/**
 * HTTPS Server for local development
 * 启动本地 HTTPS 服务器以支持麦克风等安全功能
 */

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const PORT = 8080;
const SSL_PORT = 8443;

// 生成自签名证书（如果不存在）
const certPath = path.join(__dirname, 'cert');
const keyPath = path.join(certPath, 'server.key');
const certFilePath = path.join(certPath, 'server.crt');

function ensureCerts() {
    if (!fs.existsSync(certPath)) {
        fs.mkdirSync(certPath, { recursive: true });
    }

    if (!fs.existsSync(keyPath) || !fs.existsSync(certFilePath)) {
        console.log('生成自签名证书...');
        const { execSync } = require('child_process');
        try {
            execSync(`openssl req -x509 -newkey rsa:2048 -keyout "${keyPath}" -out "${certFilePath}" -days 365 -nodes -subj "/CN=localhost"`, { stdio: 'inherit' });
            console.log('证书生成成功');
        } catch (e) {
            console.error('证书生成失败:', e.message);
            process.exit(1);
        }
    }
}

function getMimeType(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    const mimeTypes = {
        '.html': 'text/html',
        '.js': 'application/javascript',
        '.css': 'text/css',
        '.json': 'application/json',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.svg': 'image/svg+xml',
        '.ico': 'image/x-icon',
    };
    return mimeTypes[ext] || 'application/octet-stream';
}

function serveFile(res, filePath) {
    fs.readFile(filePath, (err, data) => {
        if (err) {
            res.writeHead(404, { 'Content-Type': 'text/plain' });
            res.end('Not Found');
            return;
        }
        res.writeHead(200, {
            'Content-Type': getMimeType(filePath),
            'Cache-Control': 'no-store, no-cache, must-revalidate',
            'Pragma': 'no-cache',
            'Expires': '0'
        });
        res.end(data);
    });
}

function startHTTPServer() {
    const server = http.createServer((req, res) => {
        let filePath = path.join(__dirname, req.url === '/' ? 'login.html' : req.url);

        // 安全处理：不允许访问上级目录
        if (!filePath.startsWith(__dirname)) {
            res.writeHead(403);
            res.end('Forbidden');
            return;
        }

        // 移除查询参数
        filePath = filePath.split('?')[0];

        if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
            filePath = path.join(filePath, 'index.html');
        }

        serveFile(res, filePath);
    });

    server.listen(PORT, () => {
        console.log(`HTTP Server running: http://localhost:${PORT}`);
    });
}

function startHTTPSServer() {
    ensureCerts();

    const server = https.createServer({
        key: fs.readFileSync(keyPath),
        cert: fs.readFileSync(certFilePath),
    }, (req, res) => {
        let filePath = path.join(__dirname, req.url === '/' ? 'login.html' : req.url);

        if (!filePath.startsWith(__dirname)) {
            res.writeHead(403);
            res.end('Forbidden');
            return;
        }

        filePath = filePath.split('?')[0];

        if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
            filePath = path.join(filePath, 'index.html');
        }

        serveFile(res, filePath);
    });

    server.listen(SSL_PORT, () => {
        console.log(`HTTPS Server running: https://localhost:${SSL_PORT}`);
        console.log('\n麦克风测试请访问: https://localhost:${SSL_PORT}/interaction.html');
    });
}

// 启动服务器
console.log('启动本地 HTTPS 服务器...');
console.log('');
startHTTPServer();
startHTTPSServer();
