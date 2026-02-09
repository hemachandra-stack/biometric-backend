const http = require('http');
const httpProxy = require('http-proxy');

// Create a proxy server
const proxy = httpProxy.createProxyServer({});

// Config
const PORT = 8080;
const BACKEND_URL = 'http://localhost:5000';
const FRONTEND_URL = 'http://localhost:5173';

const server = http.createServer((req, res) => {
    // Route requests
    if (req.url.startsWith('/api')) {
        // Forward to backend
        console.log(`[Proxy] API Request: ${req.url} -> ${BACKEND_URL}`);
        proxy.web(req, res, { target: BACKEND_URL });
    } else {
        // Forward everything else to frontend
        console.log(`[Proxy] Web Request: ${req.url} -> ${FRONTEND_URL}`);
        proxy.web(req, res, { target: FRONTEND_URL });
    }
});

// Error handling
proxy.on('error', (err, req, res) => {
    console.error('[Proxy Error]', err);
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('Proxy Error');
});

console.log(`--- Unified Proxy Running on port ${PORT} ---`);
console.log(`Routing /api to ${BACKEND_URL}`);
console.log(`Routing other to ${FRONTEND_URL}`);
server.listen(PORT);
