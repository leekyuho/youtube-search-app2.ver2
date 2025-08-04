const express = require('express');
const router = express.Router();

console.log('🛣️  Router module loading...');

// 컨트롤러와 미들웨어 import
const searchController = require('../controllers/searchController');
const { validateSearchInput, validateFilters } = require('../middleware/security');

// 검색 라우트 (통합 검색)
router.get('/search', 
    validateSearchInput, 
    validateFilters, 
    (req, res) => searchController.search(req, res)
);

// 구독자 정보 업데이트 라우트
router.post('/subscribers', 
    (req, res) => searchController.getSubscribers(req, res)
);

// 성과 분석 업데이트 라우트
router.post('/performance', 
    (req, res) => searchController.updatePerformance(req, res)
);

// 시스템 상태 확인 라우트
router.get('/status', 
    (req, res) => searchController.getStatus(req, res)
);

// 테스트 라우트
router.get('/test', (req, res) => {
    res.json({
        success: true,
        message: 'Integrated search API is working!',
        timestamp: new Date().toISOString(),
        availableRoutes: [
            'GET /api/search?query=검색어',
            'POST /api/subscribers',
            'POST /api/performance',
            'GET /api/status',
            'GET /api/test'
        ]
    });
});

console.log('🛣️  Router setup completed with integrated search');

module.exports = router;
