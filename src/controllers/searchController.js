const integratedSearchService = require('../services/integratedSearchService');
const youtubeService = require('../services/youtubeService');

class SearchController {
    constructor() {
        console.log('🎯 SearchController initialized with integrated search');
    }

    // 통합 검색 (즉시 응답)
    async search(req, res) {
        try {
            const { query, page = 0, limit = 20, duration, uploadDate, sortBy } = req.query;
            
            console.log('🔍 Integrated search request:', {
                query,
                page: parseInt(page),
                limit: parseInt(limit),
                filters: { duration, uploadDate, sortBy }
            });

            // 통합 검색 실행
            const searchResult = await integratedSearchService.search(query, {
                maxResults: parseInt(limit),
                page: parseInt(page),  // 페이지 정보 전달
                limit: parseInt(limit),
                duration,
                uploadDate,
                sortBy
            });

            const response = {
                success: true,
                data: {
                    videos: searchResult.videos,
                    totalResults: searchResult.totalResults,
                    hasMore: searchResult.hasMore,  // ← 이 줄 추가 (주석 제거)
                    query: query,
                    page: parseInt(page),
                    limit: parseInt(limit),
                    channelIds: searchResult.channelIds,
                    isQuickResponse: true
                },
                timestamp: new Date().toISOString()
            };

            console.log('⚡ Integrated search completed:', {
                page: parseInt(page),
                videosCount: searchResult.videos.length,
                hasMore: searchResult.hasMore,  // 로그에서도 확인
                totalResults: searchResult.totalResults
            });

            res.json(response);

        } catch (error) {
            console.error('❌ Search error:', error);
            res.status(500).json({
                success: false,
                error: error.message || 'Search failed',
                code: 'SEARCH_ERROR'
            });
        }
    }



    // 구독자 정보 실시간 업데이트
    async getSubscribers(req, res) {
        try {
            const { channelIds } = req.body;
            
            console.log('📊 Subscriber info request for:', channelIds?.length, 'channels');

            if (!channelIds || !Array.isArray(channelIds)) {
                return res.status(400).json({
                    success: false,
                    error: 'Channel IDs array is required',
                    code: 'MISSING_CHANNEL_IDS'
                });
            }

            // YouTube Data API로 채널 정보 가져오기
            const channelsInfo = await youtubeService.getChannelsInfo(channelIds);

            const response = {
                success: true,
                data: channelsInfo.map(channel => ({
                    channelId: channel.channelId,
                    channelName: channel.channelName,
                    subscribers: channel.subscriberCount,
                    subscribersFormatted: this.formatNumber(channel.subscriberCount),
                    totalViews: channel.viewCount,
                    videoCount: channel.videoCount
                })),
                timestamp: new Date().toISOString()
            };

            console.log('✅ Subscriber info retrieved for', channelsInfo.length, 'channels');
            res.json(response);

        } catch (error) {
            console.error('❌ Subscribers error:', error);
            res.status(500).json({
                success: false,
                error: error.message || 'Failed to get subscriber info',
                code: 'SUBSCRIBERS_ERROR'
            });
        }
    }

    // 성과 분석 업데이트
    async updatePerformance(req, res) {
        try {
            const { videos } = req.body;

            if (!videos || !Array.isArray(videos)) {
                return res.status(400).json({
                    success: false,
                    error: 'Videos array is required'
                });
            }

            console.log('🎯 Performance update request for:', videos.length, 'videos');

            // 구독자 정보 업데이트
            const updatedVideos = await integratedSearchService.updateSubscriberInfo(videos);

            const response = {
                success: true,
                data: updatedVideos.map(video => ({
                    videoId: video.videoId,
                    subscribers: video.subscribers,
                    subscribersFormatted: video.subscribersFormatted,
                    performanceScore: video.performanceScore
                })),
                timestamp: new Date().toISOString()
            };

            console.log('✅ Performance analysis completed');
            res.json(response);

        } catch (error) {
            console.error('❌ Performance update error:', error);
            res.status(500).json({
                success: false,
                error: error.message || 'Performance update failed'
            });
        }
    }

    // 시스템 상태 확인
    async getStatus(req, res) {
        try {
            // yt-dlp 버전 확인
            let ytdlpVersion = 'Unknown';
            try {
                const ytdlpService = require('../services/ytdlpService');
                ytdlpVersion = await ytdlpService.checkVersion();
            } catch (error) {
                ytdlpVersion = 'Not Available';
            }

            const response = {
                success: true,
                data: {
                    ytdlp: {
                        version: ytdlpVersion,
                        status: ytdlpVersion !== 'Not Available' ? 'OK' : 'ERROR'
                    },
                    youtubeApi: {
                        configured: !!require('../../config/config').youtube.apiKey,
                        status: !!require('../../config/config').youtube.apiKey ? 'OK' : 'MISSING_KEY'
                    },
                    cache: {
                        status: 'OK',
                        keys: require('../../config/cache').keys().length
                    }
                },
                timestamp: new Date().toISOString()
            };

            res.json(response);

        } catch (error) {
            console.error('❌ Status check error:', error);
            res.status(500).json({
                success: false,
                error: 'Status check failed'
            });
        }
    }

    // 숫자 포맷팅 헬퍼
    formatNumber(num) {
        if (typeof num !== 'number') return '0';
        return num.toLocaleString('ko-KR');
    }
}

module.exports = new SearchController();
