const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 8080;

app.use(cors());

// ROUTING
app.get('/', (req, res) => res.json({ message: "KantinKu V2 Gateway" }));

// 1. Auth Service
app.use('/auth', createProxyMiddleware({ 
    target: process.env.USER_SERVICE_URL || 'http://kantinku-user:3001', 
    changeOrigin: true,
    pathRewrite: { '^/auth': '' }
}));

// 2. Menu Service (Termasuk Uploads)
app.use('/menu', createProxyMiddleware({ 
    target: process.env.MENU_SERVICE_URL || 'http://kantinku-menu:3002', 
    changeOrigin: true,
    // NOTE: Kita TIDAK me-rewrite path '/menu/uploads' agar express.static di service menu bisa menangkapnya
    pathRewrite: (path, req) => {
        if (path.startsWith('/menu/uploads')) return path.replace('/menu', ''); // /menu/uploads/abc.jpg -> /uploads/abc.jpg
        return path.replace('/menu', ''); // /menu -> /
    }
}));

// 3. Order Service
app.use('/graphql', createProxyMiddleware({ 
    target: process.env.ORDER_SERVICE_URL || 'http://kantinku-order:4000', 
    changeOrigin: true
}));

app.listen(PORT, () => console.log(`Gateway V2 running on ${PORT}`));