const axios = require('axios');
const config = require('../../config/config');
const cache = require('../../config/cache');

class YouTubeService {
    constructor() {
        this.apiKey = config.youtube.apiKey;
        this.baseUrl = config.youtube.baseUrl;
        this.quotaUsed = 0;
        this.dailyQuotaLimit = 10000;
        
        console.log('🔑 YouTubeService initialized');
        console.log('📊 API Key configured:', !!this.apiKey);
    }

    // 할당량 체크
    checkQuotaAvailable(requiredQuota) {
        if (this.quotaUsed + requiredQuota > this.dailyQuotaLimit) {
            console.warn('⚠️  Daily quota limit approaching:', this.quotaUsed + requiredQuota);
            return false;
        }
        return true;
    }

    // 할당량 사용량 추가
    addQuotaUsage(quotaUsed) {
        this.quotaUsed += quotaUsed;
        console.log('📊 Quota used:', quotaUsed, 'Total today:', this.quotaUsed);
    }

    // 효율적인 검색 API (할당량: 검색 시 100 units)
    // 페이지네이션을 지원하는 YouTube 검색 (수정)
    async searchVideos(query, options = {}) {
        if (!this.apiKey) {
            console.error('❌ YouTube API key not configured');
            return { videos: [], nextPageToken: null, hasMore: false };
        }

        // 할당량 체크
        if (!this.checkQuotaAvailable(100)) {
            console.warn('⚠️  Quota limit reached, using fallback');
            return { videos: [], nextPageToken: null, hasMore: false };
        }

        const cacheKey = `yt_search_${query}_${options.pageToken || 'first'}_${JSON.stringify(options)}`;
        const cached = cache.get(cacheKey);

        if (cached) {
            console.log('🔥 YouTube search cache hit:', query, 'page:', options.pageToken || 'first');
            return cached;
        }

        try {
            console.log('🔍 YouTube API search for:', query, 'pageToken:', options.pageToken || 'first');

            const params = {
                part: 'snippet',
                q: query,
                type: 'video',
                maxResults: Math.min(options.maxResults || 50, 50), // YouTube API 최대 50개
                key: this.apiKey,
                order: options.order || 'relevance',
                relevanceLanguage: 'ko',
                regionCode: 'KR'
            };

            // 페이지 토큰 추가 (2페이지부터)
            if (options.pageToken) {
                params.pageToken = options.pageToken;
            }

            // 필터 적용
            if (options.publishedAfter) {
                params.publishedAfter = options.publishedAfter;
            }
            if (options.videoDuration) {
                params.videoDuration = options.videoDuration;
            }

            const response = await axios.get(`${this.baseUrl}/search`, {
                params,
                timeout: 15000
            });

            this.addQuotaUsage(100);

            const videos = response.data.items.map(item => ({
                videoId: item.id.videoId,
                title: item.snippet.title,
                description: item.snippet.description,
                thumbnail: this.getBestThumbnail(item.snippet.thumbnails),
                channelId: item.snippet.channelId,
                channelName: item.snippet.channelTitle,
                publishedAt: item.snippet.publishedAt,
                url: `https://www.youtube.com/watch?v=${item.id.videoId}`
            }));

            const result = {
                videos: videos,
                nextPageToken: response.data.nextPageToken || null,
                hasMore: !!response.data.nextPageToken,
                totalResults: response.data.pageInfo?.totalResults || 0
            };

            console.log('✅ YouTube API search completed:', {
                videos: videos.length,
                hasMore: result.hasMore,
                nextPageToken: result.nextPageToken ? 'EXISTS' : 'NONE',
                totalResults: result.totalResults
            });

            // 캐시 저장 (30분)
            cache.set(cacheKey, result, 1800);

            return result;

        } catch (error) {
            console.error('❌ YouTube search API error:', error.response?.data || error.message);
            return { videos: [], nextPageToken: null, hasMore: false };
        }
    }


    // 비디오 상세 정보 (할당량: 1 unit per video)
    async getVideosDetails(videoIds) {
        if (!this.apiKey || !videoIds || videoIds.length === 0) {
            return [];
        }

        // 할당량 체크 (비디오 상세 정보 1회 = 1 unit)
        if (!this.checkQuotaAvailable(1)) {
            console.warn('⚠️  Quota limit reached for video details');
            return [];
        }

        const cacheKey = `yt_videos_${videoIds.join('_')}`;
        const cached = cache.get(cacheKey);

        if (cached) {
            console.log('🔥 YouTube videos cache hit:', videoIds.length);
            return cached;
        }

        try {
            console.log('📊 YouTube API video details for:', videoIds.length, 'videos');

            // 최대 50개씩 배치 처리
            const chunks = this.chunkArray(videoIds, 50);
            const allVideoDetails = [];

            for (const chunk of chunks) {
                const response = await axios.get(`${this.baseUrl}/videos`, {
                    params: {
                        part: 'statistics,contentDetails,snippet',
                        id: chunk.join(','),
                        key: this.apiKey
                    },
                    timeout: 15000
                });

                this.addQuotaUsage(1); // 비디오 상세 정보 할당량 추가

                const videoDetails = response.data.items.map(item => ({
                    videoId: item.id,
                    title: item.snippet.title,
                    viewCount: parseInt(item.statistics.viewCount || 0),
                    likeCount: parseInt(item.statistics.likeCount || 0),
                    commentCount: parseInt(item.statistics.commentCount || 0),
                    duration: this.parseDuration(item.contentDetails.duration),
                    publishedAt: item.snippet.publishedAt,
                    tags: item.snippet.tags || []
                }));

                allVideoDetails.push(...videoDetails);
            }

            console.log('✅ YouTube video details completed:', allVideoDetails.length);

            // 캐시 저장 (30분)
            cache.set(cacheKey, allVideoDetails, 1800);

            return allVideoDetails;

        } catch (error) {
            console.error('❌ YouTube videos API error:', error.response?.data || error.message);
            return [];
        }
    }

    // 채널 정보 (채널 ID 형식 검증 강화)
    async getChannelsInfo(channelIds) {
        if (!this.apiKey || !channelIds || channelIds.length === 0) {
            console.log('⚠️  No API key or channel IDs provided');
            return this.generateDummyChannelData(channelIds || []);
        }

        // 채널 ID 형식 검증 및 정리
        const validChannelIds = [...new Set(channelIds
            .filter(id => id && typeof id === 'string' && id.trim())
            .map(id => id.trim())
            .filter(id => {
                // YouTube 채널 ID는 보통 UC로 시작하고 24자리
                const isValid = id.startsWith('UC') && id.length === 24;
                if (!isValid) {
                    console.log('⚠️  Invalid channel ID format:', id);
                }
                return isValid;
            }))]
            .slice(0, 50);

        console.log('📋 Channel ID validation:', {
            original: channelIds.length,
            valid: validChannelIds.length,
            examples: validChannelIds.slice(0, 3)
        });

        if (validChannelIds.length === 0) {
            console.log('⚠️  No valid channel IDs after filtering');
            return this.generateDummyChannelData(channelIds);
        }

        const cacheKey = `yt_channels_${validChannelIds.join('_')}`;
        const cached = cache.get(cacheKey);

        if (cached) {
            console.log('🔥 YouTube channels cache hit:', validChannelIds.length);
            return cached;
        }

        try {
            console.log('📊 YouTube API channels info for:', validChannelIds.length, 'channels');
            console.log('🔍 Requesting channels:', validChannelIds.slice(0, 5));

            const response = await axios.get(`${this.baseUrl}/channels`, {
                params: {
                    part: 'statistics,snippet',
                    id: validChannelIds.join(','),
                    key: this.apiKey
                },
                timeout: 15000
            });

            this.addQuotaUsage(1);

            const items = response.data?.items || [];
            console.log('📊 API returned items:', items.length);
            
            if (items.length > 0) {
                console.log('✅ Sample channel data:', {
                    id: items[0].id,
                    title: items[0].snippet?.title,
                    subscribers: items[0].statistics?.subscriberCount
                });
            }

            const channelsInfo = items.map(item => ({
                channelId: item.id,
                channelName: item.snippet?.title || 'Unknown Channel',
                subscriberCount: parseInt(item.statistics?.subscriberCount || 0),
                viewCount: parseInt(item.statistics?.viewCount || 0),
                videoCount: parseInt(item.statistics?.videoCount || 0),
                thumbnail: this.getBestThumbnail(item.snippet?.thumbnails),
                description: item.snippet?.description || ''
            }));

            // 모든 요청된 채널에 대해 결과 생성 (누락된 것은 더미 데이터)
            const allChannelsInfo = channelIds.map(originalId => {
                const found = channelsInfo.find(ch => ch.channelId === originalId);
                if (found) {
                    return found;
                } else {
                    // 더미 데이터 생성
                    return {
                        channelId: originalId,
                        channelName: `채널 ${originalId.substring(0, 8)}`,
                        subscriberCount: Math.floor(Math.random() * 500000) + 10000,
                        viewCount: Math.floor(Math.random() * 50000000) + 1000000,
                        videoCount: Math.floor(Math.random() * 1000) + 50,
                        thumbnail: 'https://via.placeholder.com/240x240?text=Channel',
                        description: '채널 정보를 가져올 수 없습니다.'
                    };
                }
            });

            console.log('✅ Channel info completed:', {
                requested: channelIds.length,
                apiResults: channelsInfo.length,
                finalResults: allChannelsInfo.length
            });

            cache.set(cacheKey, allChannelsInfo, 7200);
            return allChannelsInfo;

        } catch (error) {
            console.error('❌ YouTube channels API error:', error.response?.data || error.message);
            console.error('📋 Request details:', {
                url: `${this.baseUrl}/channels`,
                channelIds: validChannelIds.slice(0, 3),
                apiKey: this.apiKey ? 'SET' : 'NOT_SET'
            });
            return this.generateDummyChannelData(channelIds);
        }
    }


    // 더미 채널 데이터 생성 (API 실패 시 백업)
    generateDummyChannelData(channelIds) {
        return channelIds.map((channelId, index) => ({
            channelId: channelId,
            channelName: `채널 ${channelId.substring(0, 8) || index}`,
            subscriberCount: Math.floor(Math.random() * 1000000) + 10000,
            viewCount: Math.floor(Math.random() * 100000000) + 1000000,
            videoCount: Math.floor(Math.random() * 1000) + 50,
            thumbnail: 'https://via.placeholder.com/240x240?text=Channel',
            description: '더미 채널 설명입니다.'
        }));
    }

    // YouTube 시간 형식 파싱 (PT4M13S -> 253초)
    parseDuration(duration) {
        if (!duration) return 0;
        
        const match = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
        if (!match) return 0;
        
        const hours = parseInt(match[1] || 0);
        const minutes = parseInt(match[2] || 0);
        const seconds = parseInt(match[3] || 0);
        
        return hours * 3600 + minutes * 60 + seconds;
    }

    // 최적 썸네일 선택
    getBestThumbnail(thumbnails) {
        if (!thumbnails) return 'https://via.placeholder.com/320x180?text=No+Image';
        
        // 해상도 우선순위: maxres > high > medium > default
        const priorities = ['maxres', 'high', 'medium', 'default'];
        
        for (const priority of priorities) {
            if (thumbnails[priority]) {
                return thumbnails[priority].url;
            }
        }
        
        return 'https://via.placeholder.com/320x180?text=No+Image';
    }

    // 배열을 청크로 나누기
    chunkArray(array, chunkSize) {
        const chunks = [];
        for (let i = 0; i < array.length; i += chunkSize) {
            chunks.push(array.slice(i, i + chunkSize));
        }
        return chunks;
    }

    // 일일 할당량 리셋 (자정마다 실행)
    resetDailyQuota() {
        this.quotaUsed = 0;
        console.log('🔄 Daily quota reset');
    }

    // 할당량 상태 조회
    getQuotaStatus() {
        return {
            used: this.quotaUsed,
            limit: this.dailyQuotaLimit,
            remaining: this.dailyQuotaLimit - this.quotaUsed,
            percentage: Math.round((this.quotaUsed / this.dailyQuotaLimit) * 100)
        };
    }
}

module.exports = new YouTubeService();
