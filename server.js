const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const config = require('./config/config');

console.log('🚀 Starting server...');

const app = express();

// 미들웨어 설정
// 기존: app.use(helmet());
// 수정: 아래 코드로 교체

app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            scriptSrc: ["'self'"],
            imgSrc: [
                "'self'", 
                "data:", 
                "https://i.ytimg.com",           // YouTube 썸네일
                "https://img.youtube.com",       // YouTube 이미지
                "https://via.placeholder.com"    // 플레이스홀더 이미지
            ],
            connectSrc: ["'self'"]
        }
    }
}));


app.use(cors());
app.use(morgan('dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// API 라우터 연결
try {
    const apiRouter = require('./src/routes');
    app.use('/api', apiRouter);
    console.log('✅ API routes loaded successfully');
} catch (error) {
    console.error('❌ Failed to load API routes:', error);
    process.exit(1);
}

// 기본 라우트
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/health', (req, res) => {
    res.json({ 
        status: 'OK', 
        timestamp: new Date().toISOString(),
        apiKey: config.youtube?.apiKey ? 'Configured' : 'Missing',
        environment: config.server?.env || 'unknown'
    });
});

// 에러 핸들링
app.use((err, req, res, next) => {
    console.error('❌ Server error:', err.stack);
    res.status(500).json({ 
        success: false,
        error: 'Something went wrong!',
        ...(config.server?.env === 'development' && { stack: err.stack })
    });
});

app.use((req, res) => {
    res.status(404).json({ 
        success: false,
        error: 'Route not found',
        availableRoutes: [
            'GET /',
            'GET /health',
            'GET /api/test',
            'GET /api/search?query=검색어',
            'POST /api/subscribers'
        ]
    });
});

const PORT = config.server?.port || 3000;
app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log(`📝 Environment: ${config.server?.env || 'development'}`);
    console.log(`🔑 YouTube API: ${config.youtube?.apiKey ? '✅ Configured' : '❌ Missing'}`);
    console.log('📋 Available endpoints:');
    console.log('  - GET  /health');
    console.log('  - GET  /api/test');
    console.log('  - GET  /api/search?query=테스트');
    console.log('  - POST /api/subscribers');
});

module.exports = app;
