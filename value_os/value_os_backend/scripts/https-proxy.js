/**
 * HTTPS Proxy for HTTP Backend
 * 将后端 HTTP 服务通过 HTTPS 暴露
 */

const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');

const BACKEND_HOST = 'localhost';
const BACKEND_PORT = 3000;
const PROXY_PORT = 3001;

// 证书路径
const certPath = path.join(__dirname, '../../value_app/cert');
const keyPath = path.join(certPath, 'server.key');
const certFilePath = path.join(certPath, 'server.crt');

function createProxy() {
    const options = {
        key: fs.readFileSync(keyPath),
        cert: fs.readFileSync(certFilePath),
    };

    const server = https.createServer(options, (req, res) => {
        // 创建到后端的连接
        const proxyReq = http.request({
            hostname: BACKEND_HOST,
            port: BACKEND_PORT,
            path: req.url,
            method: req.method,
            headers: req.headers,
        }, (proxyRes) => {
            // 处理重定向
            if (proxyRes.statusCode >= 300 && proxyRes.statusCode < 400) {
                res.writeHead(proxyRes.statusCode, proxyRes.headers);
                proxyRes.pipe(res);
                return;
            }

            // 设置 CORS 头
            const headers = {
                ...proxyRes.headers,
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization',
            };

            res.writeHead(proxyRes.statusCode, headers);
            proxyRes.pipe(res);
        });

        proxyReq.on('error', (err) => {
            console.error('代理请求错误:', err.message);
            res.writeHead(502, { 'Content-Type': 'text/plain' });
            res.end('Bad Gateway');
        });

        req.pipe(proxyReq);
    });

    return server;
}

console.log('启动 HTTPS 代理...\n');

const proxy = createProxy();
proxy.listen(PROXY_PORT, () => {
    console.log(`HTTPS 代理: https://localhost:${PROXY_PORT}`);
    console.log(`后端 HTTP: http://localhost:${BACKEND_PORT}`);
    console.log('\n前端 api.js 应配置为: https://localhost:' + PROXY_PORT + '/api');
});
