const validator = require('validator');

// 검색어 입력 검증 미들웨어
const validateSearchInput = (req, res, next) => {
    const { query } = req.query;
    
    console.log('🔍 Validating search input:', query);
    
    if (!query) {
        return res.status(400).json({
            success: false,
            error: 'Search query is required',
            code: 'MISSING_QUERY'
        });
    }
    
    // 길이 검증
    if (!validator.isLength(query, { min: 1, max: 100 })) {
        return res.status(400).json({
            success: false,
            error: 'Search query must be between 1 and 100 characters',
            code: 'INVALID_QUERY_LENGTH'
        });
    }
    
    // XSS 방지를 위한 입력 정제
    req.query.query = validator.escape(query.trim());
    
    console.log('✅ Search input validated successfully');
    next();
};

// 필터 파라미터 검증 미들웨어
const validateFilters = (req, res, next) => {
    const { duration, uploadDate, sortBy } = req.query;
    
    console.log('🔍 Validating filters:', { duration, uploadDate, sortBy });
    
    // 유효한 값들 정의
    const validDurations = ['', 'short', 'long', undefined];
    const validUploadDates = ['', 'day', 'week', 'month', 'year', undefined];
    const validSortBy = ['relevance', 'date', 'viewCount', 'rating', undefined];
    
    // duration 검증
    if (duration && !validDurations.includes(duration)) {
        return res.status(400).json({
            success: false,
            error: 'Invalid duration filter. Must be: short, long, or empty',
            code: 'INVALID_DURATION'
        });
    }
    
    // uploadDate 검증
    if (uploadDate && !validUploadDates.includes(uploadDate)) {
        return res.status(400).json({
            success: false,
            error: 'Invalid upload date filter. Must be: day, week, month, year, or empty',
            code: 'INVALID_UPLOAD_DATE'
        });
    }
    
    // sortBy 검증
    if (sortBy && !validSortBy.includes(sortBy)) {
        return res.status(400).json({
            success: false,
            error: 'Invalid sort by filter. Must be: relevance, date, viewCount, rating, or empty',
            code: 'INVALID_SORT_BY'
        });
    }
    
    console.log('✅ Filters validated successfully');
    next();
};

// 디버깅을 위한 로그 추가
console.log('🔧 Security middleware loaded:', {
    validateSearchInput: typeof validateSearchInput,
    validateFilters: typeof validateFilters
});

module.exports = {
    validateSearchInput,
    validateFilters
};
