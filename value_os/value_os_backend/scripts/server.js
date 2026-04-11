/**
 * HTTPS Server with HTTP backend
 * 启动 HTTPS 前端服务器，后端使用已有的 HTTP 服务
 */

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const HTTP_PORT = 8080;
const HTTPS_PORT = 8443;

// 生成自签名证书
const certPath = path.join(__dirname, '../../value_app/cert');
const keyPath = path.join(certPath, 'server.key');
const certFilePath = path.join(certPath, 'server.crt');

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

function createServer(isHTTPS) {
    const server = isHTTPS
        ? https.createServer({
            key: fs.readFileSync(keyPath),
            cert: fs.readFileSync(certFilePath),
        })
        : http.createServer();

    server.on('request', (req, res) => {
        let filePath = path.join(__dirname, '../../value_app', req.url === '/' ? 'login.html' : req.url);

        if (!filePath.startsWith(path.join(__dirname, '../../value_app'))) {
            res.writeHead(403);
            res.end('Forbidden');
            return;
        }

        filePath = filePath.split('?')[0];

        if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
            filePath = path.join(filePath, 'index.html');
        }

        fs.readFile(filePath, (err, data) => {
            if (err) {
                res.writeHead(404, { 'Content-Type': 'text/plain' });
                res.end('Not Found: ' + filePath);
                return;
            }
            res.writeHead(200, { 'Content-Type': getMimeType(filePath) });
            res.end(data);
        });
    });

    return server;
}

// 启动服务器
console.log('启动前端 HTTPS 服务器...\n');

const httpServer = createServer(false);
const httpsServer = createServer(true);

httpServer.listen(HTTP_PORT, () => {
    console.log(`HTTP Server: http://localhost:${HTTP_PORT}`);
});

httpsServer.listen(HTTPS_PORT, () => {
    console.log(`HTTPS Server: https://localhost:${HTTPS_PORT}`);
    console.log('\n麦克风测试请访问: https://localhost:' + HTTPS_PORT + '/interaction.html');
});
