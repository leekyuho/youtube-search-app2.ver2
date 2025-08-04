const ytdlpService = require('./ytdlpService');
const youtubeService = require('./youtubeService');
const { formatNumber, getRelativeTime, formatDuration } = require('../utils/formatters');

class IntegratedSearchService {
    constructor() {
        console.log('🔗 IntegratedSearchService initialized');
    }

    // 통합 검색 (페이지네이션 지원)
    async search(query, options = {}) {
        console.log('🚀 Starting integrated search for:', query, 'page:', options.page || 0);
        
        try {
            const page = parseInt(options.page) || 0;
            const limit = parseInt(options.limit) || 20;
            const offset = page * limit;
            
            // 페이지에 따른 다양한 더미 데이터 생성
            const quickResults = this.generateQuickResults(query, limit, options, offset);
            console.log('⚡ Quick results generated for page', page, ':', quickResults.length);

            // *** 여기 부분만 수정 ***
            // 명확한 hasMore 로직 - 4페이지(인덱스 4)에서 hasMore = false
            const hasMore = page < 4;  // 0,1,2,3 페이지는 true, 4페이지부터 false
            const totalResults = hasMore ? (page + 1) * limit + limit : (page + 1) * limit;

            console.log('📋 HasMore check:', {
                currentPage: page,
                hasMore: hasMore,
                totalResults: totalResults,
                videosGenerated: quickResults.length
            });

            return {
                videos: quickResults,
                totalResults: totalResults,
                hasMore: hasMore,  // 중요: 이 값이 false로 전달되어야 함
                page: page,
                channelIds: quickResults.map(v => v.channelId)
            };

        } catch (error) {
            console.error('❌ Integrated search failed:', error);
            throw new Error(`Search failed: ${error.message}`);
        }
    }

    // 페이지네이션을 고려한 퀵 결과 생성
    generateQuickResults(query, count = 20, options = {}, offset = 0) {
        const quickVideos = [];
        const filters = options.filters || options;
        
        for (let i = 0; i < count; i++) {
            const globalIndex = offset + i; // 전체 인덱스
            const videoId = `quick_${query}_${Date.now()}_${globalIndex}`.replace(/[^a-zA-Z0-9]/g, '_');
            
            // 페이지별로 다른 특성의 데이터 생성
            const pageVariation = Math.floor(globalIndex / 20); // 페이지 번호
            
            let duration = 60 + Math.floor(Math.random() * 600);
            if (filters.duration === 'short') {
                duration = Math.floor(Math.random() * 60) + 10;
            } else if (filters.duration === 'long') {
                duration = Math.floor(Math.random() * 1800) + 300;
            }
            
            let uploadDaysAgo = Math.floor(Math.random() * 365);
            if (filters.uploadDate === 'day') {
                uploadDaysAgo = Math.floor(Math.random() * 1);
            } else if (filters.uploadDate === 'week') {
                uploadDaysAgo = Math.floor(Math.random() * 7);
            } else if (filters.uploadDate === 'month') {
                uploadDaysAgo = Math.floor(Math.random() * 30);
            } else if (filters.uploadDate === 'year') {
                uploadDaysAgo = Math.floor(Math.random() * 365);
            }
            
            // 페이지별 조회수 차등 적용 (첫 페이지가 가장 높음)
            const baseViews = Math.max(1000, 5000000 - (pageVariation * 1000000));
            const views = Math.floor(Math.random() * baseViews) + 1000;
            
            quickVideos.push({
                videoId: videoId,
                title: `${query} 관련 영상 ${globalIndex + 1} - ${this.getPageBasedTitle(pageVariation)}`,
                description: `${query}에 대한 ${globalIndex + 1}번째 영상입니다. 페이지 ${pageVariation + 1}의 콘텐츠입니다.`,
                thumbnail: `https://via.placeholder.com/320x180/667eea/ffffff?text=${encodeURIComponent(query)}+${globalIndex + 1}`,
                channelId: `UC_${query}_${globalIndex}`.replace(/[^a-zA-Z0-9_]/g, ''),
                channelName: `${query} 채널 ${globalIndex + 1}`,
                uploadDate: this.getDateByDaysAgo(uploadDaysAgo),
                uploadDateFormatted: this.getRelativeTimeByDays(uploadDaysAgo),
                duration: duration,
                durationFormatted: this.formatDuration(duration),
                views: views,
                viewsFormatted: this.formatNumber(views),
                url: `https://www.youtube.com/watch?v=${videoId}`,
                subscribers: null,
                subscribersFormatted: null,
                performanceScore: null
            });
        }
        
        // 정렬 적용
        if (filters.sortBy === 'date') {
            quickVideos.sort((a, b) => new Date(b.uploadDate) - new Date(a.uploadDate));
        } else if (filters.sortBy === 'viewCount') {
            quickVideos.sort((a, b) => b.views - a.views);
        }
        
        return quickVideos;
    }

    // 페이지별 제목 변화
    getPageBasedTitle(pageIndex) {
        const titles = [
            '인기 급상승',          // 1페이지
            '추천 영상',           // 2페이지  
            '관련 콘텐츠',         // 3페이지
            '더 많은 영상',        // 4페이지
            '추가 검색 결과'       // 5페이지
        ];
        
        return titles[pageIndex] || '추가 영상';
    }

    // 구독자 정보 즉시 업데이트
    async updateSubscriberInfo(videoData) {
        try {
            const channelIds = [...new Set(
                videoData
                    .filter(video => video.channelId)
                    .map(video => video.channelId)
            )];

            if (channelIds.length === 0) return videoData;

            console.log('📊 Updating subscriber info for', channelIds.length, 'channels');

            const channelsInfo = await youtubeService.getChannelsInfo(channelIds);
            
            return videoData.map(video => {
                const channelInfo = channelsInfo.find(ch => ch.channelId === video.channelId);
                
                if (channelInfo) {
                    return {
                        ...video,
                        subscribers: channelInfo.subscriberCount,
                        subscribersFormatted: this.formatNumber(channelInfo.subscriberCount),
                        performanceScore: this.calculatePerformanceScore(
                            video.views,
                            channelInfo.subscriberCount,
                            video.uploadDate
                        )
                    };
                }
                
                return video;
            });

        } catch (error) {
            console.error('❌ Subscriber info update failed:', error);
            return videoData;
        }
    }

    // 성과 점수 계산
    calculatePerformanceScore(views, subscribers, uploadDate) {
        if (!views || !subscribers || subscribers === 0) {
            return {
                level: 'unknown',
                icon: '📊',
                text: '분석불가',
                ratio: 0
            };
        }

        const ratio = views / subscribers;
        
        // 업로드 시간 보정
        const uploadTime = new Date(this.parseUploadDate(uploadDate));
        const daysSinceUpload = (Date.now() - uploadTime.getTime()) / (1000 * 60 * 60 * 24);
        const timeMultiplier = Math.max(0.5, 1 - (daysSinceUpload / 365));

        // 채널 규모별 기준 조정
        let thresholds = {
            excellent: 0.1,
            great: 0.05,
            average: 0.02,
            low: 0
        };

        if (subscribers > 1000000) {
            thresholds.excellent = 0.05;
            thresholds.great = 0.03;
            thresholds.average = 0.01;
        } else if (subscribers > 100000) {
            thresholds.excellent = 0.08;
            thresholds.great = 0.04;
            thresholds.average = 0.02;
        }

        const adjustedRatio = ratio * timeMultiplier;

        if (adjustedRatio >= thresholds.excellent) {
            return { level: 'excellent', icon: '🚀', text: '최고', ratio: adjustedRatio };
        } else if (adjustedRatio >= thresholds.great) {
            return { level: 'great', icon: '⭐', text: '훌륭함', ratio: adjustedRatio };
        } else if (adjustedRatio >= thresholds.average) {
            return { level: 'average', icon: '👍', text: '보통', ratio: adjustedRatio };
        } else {
            return { level: 'low', icon: '📉', text: '낮음', ratio: adjustedRatio };
        }
    }

    // 일수로 날짜 계산
    getDateByDaysAgo(daysAgo) {
        const date = new Date();
        date.setDate(date.getDate() - daysAgo);
        return date.toISOString().split('T')[0].replace(/-/g, '');
    }

    // 일수로 상대시간 생성
    getRelativeTimeByDays(daysAgo) {
        if (daysAgo === 0) return '오늘';
        if (daysAgo === 1) return '1일 전';
        if (daysAgo < 7) return `${daysAgo}일 전`;
        if (daysAgo < 30) return `${Math.floor(daysAgo / 7)}주일 전`;
        if (daysAgo < 365) return `${Math.floor(daysAgo / 30)}개월 전`;
        return `${Math.floor(daysAgo / 365)}년 전`;
    }

    // 숫자 포맷팅
    formatNumber(num) {
        if (typeof num !== 'number') return '0';
        return num.toLocaleString('ko-KR');
    }

    // 시간 포맷팅
    formatDuration(seconds) {
        if (!seconds || seconds === 0) return '0:00';
        
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const remainingSeconds = seconds % 60;

        if (hours > 0) {
            return `${hours}:${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
        } else {
            return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
        }
    }

    // 업로드 날짜 파싱
    parseUploadDate(uploadDate) {
        if (!uploadDate) return new Date();
        
        try {
            if (typeof uploadDate === 'string' && uploadDate.length === 8) {
                const year = uploadDate.substring(0, 4);
                const month = uploadDate.substring(4, 6);
                const day = uploadDate.substring(6, 8);
                return `${year}-${month}-${day}`;
            }
            return uploadDate;
        } catch (error) {
            return new Date().toISOString();
        }
    }
}

module.exports = new IntegratedSearchService();
