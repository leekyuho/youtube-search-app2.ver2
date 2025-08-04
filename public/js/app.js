class YouTubeSearchApp {
    constructor() {
        this.searchInput = document.getElementById('searchInput');
        this.searchBtn = document.getElementById('searchBtn');
        this.loading = document.getElementById('loading');
        this.results = document.getElementById('results');
        this.currentResults = [];
        this.isSearching = false;
        
        // 필터 요소들
        this.durationFilter = document.getElementById('durationFilter');
        this.uploadDateFilter = document.getElementById('uploadDateFilter');
        this.sortByFilter = document.getElementById('sortByFilter');
        this.applyFiltersBtn = document.getElementById('applyFiltersBtn');
        this.resetFiltersBtn = document.getElementById('resetFiltersBtn');
        
        // 검색 정보 요소들
        this.searchInfo = document.getElementById('searchInfo');
        this.searchQuery = document.getElementById('searchQuery');
        this.searchCount = document.getElementById('searchCount');
        this.activeFilters = document.getElementById('activeFilters');
        
        // 무한 스크롤 요소들
        this.loadMoreBtn = document.getElementById('loadMoreBtn');
        // this.loadMoreLoading = document.getElementById('loadMoreLoading'); // ← 이 줄 삭제
        this.endOfResults = document.getElementById('endOfResults');
        this.loadMoreSection = document.querySelector('.load-more-section');
        
        // 무한 스크롤 상태 관리
        this.currentPage = 0;
        this.isLoadingMore = false;
        this.hasMoreResults = true;
        this.currentQuery = '';
        this.currentFilters = {};
        
        this.init();
    }

    init() {
        this.searchBtn.addEventListener('click', () => this.handleSearch());
        this.searchInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.handleSearch();
        });

        this.searchInput.addEventListener('input', () => {
            const hasQuery = this.searchInput.value.trim().length > 0;
            this.searchBtn.disabled = !hasQuery || this.isSearching;
        });

        // 필터 이벤트 리스너
        this.applyFiltersBtn.addEventListener('click', () => this.handleSearch());
        this.resetFiltersBtn.addEventListener('click', () => this.resetFilters());
        
        [this.durationFilter, this.uploadDateFilter, this.sortByFilter].forEach(filter => {
            filter.addEventListener('change', () => {
                if (this.searchInput.value.trim()) {
                    this.handleSearch();
                }
            });
        });

        // 무한 스크롤 이벤트 리스너
        this.loadMoreBtn.addEventListener('click', () => this.handleLoadMore());
        
        this.loadMoreBtn.addEventListener('keypress', (e) => {
            if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault();
                this.handleLoadMore();
            }
        });

        console.log('🎬 YouTube Search App initialized with real pagination');
    }

    getFilterOptions() {
        return {
            duration: this.durationFilter.value,
            uploadDate: this.uploadDateFilter.value,
            sortBy: this.sortByFilter.value
        };
    }

    resetFilters() {
        this.durationFilter.value = '';
        this.uploadDateFilter.value = '';
        this.sortByFilter.value = 'relevance';
        
        if (this.searchInput.value.trim()) {
            this.handleSearch();
        }
        
        console.log('🔄 Filters reset');
    }

    updateActiveFilters(filters) {
        this.activeFilters.innerHTML = '';
        
        const filterLabels = {
            duration: {
                'short': '60초 이하',
                'long': '60초 이상'
            },
            uploadDate: {
                'day': '최근 1일',
                'week': '최근 1주일',
                'month': '최근 1개월',
                'year': '최근 1년'
            },
            sortBy: {
                'relevance': '관련도순',
                'date': '업로드순',
                'viewCount': '조회수순',
                'rating': '평점순'
            }
        };

        Object.entries(filters).forEach(([key, value]) => {
            if (value && value !== 'relevance') {
                const label = filterLabels[key]?.[value] || value;
                const tag = document.createElement('span');
                tag.className = 'filter-tag';
                tag.textContent = label;
                this.activeFilters.appendChild(tag);
            }
        });
    }

    updateSearchInfo(query, count, filters) {
        this.searchQuery.textContent = query;
        this.searchCount.textContent = count;
        this.updateActiveFilters(filters);
        this.searchInfo.classList.remove('hidden');
    }

    async handleSearch() {
        const query = this.searchInput.value.trim();
        if (!query || this.isSearching) return;

        // 새 검색 시 페이지 토큰 초기화 요청
        if (query !== this.currentQuery) {
            try {
                await fetch('/api/clear-tokens', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ query })
                });
                console.log('🔄 Page tokens cleared for new search');
            } catch (error) {
                console.log('⚠️  Token clear failed, continuing...');
            }
        }

        // 새 검색 시 상태 초기화
        this.currentPage = 0;
        this.hasMoreResults = true;
        this.currentQuery = query;
        this.currentFilters = this.getFilterOptions();
        
        this.showLoading();
        this.clearResults();
        this.hideLoadMoreSection();
        this.isSearching = true;

        try {
            console.log('🔍 Starting new search for:', query, 'with filters:', this.currentFilters);
            
            const searchData = await this.performSearch(query, this.currentFilters, 0);
            
            // hasMore 상태를 백엔드 응답으로 업데이트
            this.hasMoreResults = searchData.data.hasMore !== false;
            
            this.currentResults = searchData.data.videos || [];
            this.renderVideoCards(this.currentResults);
            this.updateSearchInfo(query, this.currentResults.length, this.currentFilters);
            this.hideLoading();
            
            // 더보기 섹션 표시 및 버튼 상태 업데이트
            this.showLoadMoreSection();
            this.updateLoadMoreButton();

            if (searchData.data.channelIds && searchData.data.channelIds.length > 0) {
                setTimeout(() => {
                    this.updateSubscriberInfo(searchData.data.channelIds);
                }, 1500);
            }

        } catch (error) {
            console.error('❌ Search failed:', error);
            this.showError('검색 중 오류가 발생했습니다.', error.message);
        } finally {
            this.isSearching = false;
            this.searchBtn.disabled = false;
        }
    }

    async handleLoadMore() {
        if (this.isLoadingMore || !this.hasMoreResults || !this.currentQuery) return;

        this.isLoadingMore = true;


        try {
            console.log('📄 Loading more results, page:', this.currentPage + 1);
            
            const searchData = await this.performSearch(
                this.currentQuery, 
                this.currentFilters, 
                this.currentPage + 1
            );

            if (searchData.data.videos && searchData.data.videos.length > 0) {
                this.currentResults = [...this.currentResults, ...searchData.data.videos];
                this.renderNewVideoCards(searchData.data.videos);
                this.updateSearchInfo(this.currentQuery, this.currentResults.length, this.currentFilters);
                this.currentPage++;

                // 백엔드 hasMore 값으로 업데이트
                this.hasMoreResults = searchData.data.hasMore !== false;

                if (searchData.data.channelIds && searchData.data.channelIds.length > 0) {
                    setTimeout(() => {
                        this.updateSubscriberInfo(searchData.data.channelIds);
                    }, 1000);
                }

                console.log('✅ More results loaded:', {
                    newVideos: searchData.data.videos.length,
                    totalVideos: this.currentResults.length,
                    hasMore: this.hasMoreResults,
                    currentPage: this.currentPage
                });
            } else {
                this.hasMoreResults = false;
                console.log('📄 No more results available from backend');
            }

        } catch (error) {
            console.error('❌ Load more failed:', error);
            this.showLoadMoreError();
        } finally {
            this.isLoadingMore = false;
            
            this.updateLoadMoreButton();
        }
    }

    async performSearch(query, filters, page) {
        const searchParams = new URLSearchParams({
            query,
            page: page.toString(),
            limit: '20',
            ...filters
        });
        
        const response = await fetch(`/api/search?${searchParams}`);
        const data = await response.json();

        if (!data.success) {
            throw new Error(data.error || 'Search failed');
        }

        return data;
    }

    renderNewVideoCards(videos) {
        videos.forEach((video, index) => {
            const card = this.createVideoCard(video);
            card.classList.add('newly-loaded');
            card.style.animationDelay = `${index * 0.1}s`;
            this.results.appendChild(card);
        });

        console.log('✅ Rendered', videos.length, 'new video cards');
    }

    // 실제 YouTube 기반 더보기 버튼 관리
    updateLoadMoreButton() {
        // 검색 결과가 없으면 모든 요소 숨기기
        if (this.currentResults.length === 0) {
            this.hideLoadMoreSection();
            return;
        }

        if (this.hasMoreResults && this.currentResults.length > 0) {
            // 더 많은 결과가 있을 때
            this.loadMoreBtn.classList.remove('hidden');

            this.endOfResults.classList.add('hidden');
            
            // 동적으로 다음 로드 개수 계산
            const nextCount = 20; // 기본 페이지 크기
            this.loadMoreBtn.querySelector('.load-more-count').textContent = `(+${nextCount}개)`;
            
            console.log('📄 More button shown. Current results:', this.currentResults.length, 'Page:', this.currentPage);
        } else if (this.currentResults.length > 0) {
            // 실제로 더 이상 결과가 없는 경우
            this.loadMoreBtn.classList.add('hidden');
            this.endOfResults.classList.remove('hidden');
            
            console.log('🏁 Real end of results. Total results:', this.currentResults.length);
        } else {
            this.hideLoadMoreSection();
        }
    }

    // 더보기 섹션 관리 메소드들
    showLoadMoreSection() {
        if (this.loadMoreSection) {
            this.loadMoreSection.classList.add('active');
        }
    }

    hideLoadMoreSection() {
        if (this.loadMoreSection) {
            this.loadMoreSection.classList.remove('active');
        }
        this.hideLoadMoreElements();
    }

    


    hideLoadMoreElements() {
        this.loadMoreBtn.classList.add('hidden');
        this.endOfResults.classList.add('hidden');
    }

    showLoadMoreError() {
        // 로딩 요소 대신 버튼에 에러 표시
        this.loadMoreBtn.innerHTML = `
            <div style="color: #dc3545; text-align: center;">
                <span>추가 로드 실패</span>
                <button onclick="location.reload()" style="margin-left: 1rem; padding: 0.25rem 0.5rem; background: #dc3545; color: white; border: none; border-radius: 4px; cursor: pointer;">
                    새로고침
                </button>
            </div>
        `;
    }

    async updateSubscriberInfo(channelIds) {
        try {
            console.log('📊 Updating subscriber info for', channelIds.length, 'channels');
            
            const response = await fetch('/api/subscribers', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ channelIds })
            });

            const data = await response.json();
            
            if (data.success) {
                console.log('✅ Subscriber info updated:', data.data.length);
                
                data.data.forEach(channelInfo => {
                    this.updateChannelInfo(channelInfo);
                });
            }

        } catch (error) {
            console.error('❌ Subscriber update failed:', error);
        }
    }

    updateChannelInfo(channelInfo) {
        const channelCards = document.querySelectorAll(`[data-channel-id="${channelInfo.channelId}"]`);
        
        channelCards.forEach(card => {
            const subscriberElement = card.querySelector('.subscribers-info');
            if (subscriberElement) {
                subscriberElement.textContent = `구독자 ${channelInfo.subscribersFormatted}명`;
                subscriberElement.classList.add('updated');
            }

            const videoId = card.getAttribute('data-video-id');
            const video = this.currentResults.find(v => v.videoId === videoId);
            
            if (video) {
                const performanceScore = this.calculatePerformance(
                    video.views, 
                    channelInfo.subscribers
                );
                
                const performanceBadge = card.querySelector('.performance-badge');
                if (performanceBadge) {
                    performanceBadge.className = `performance-badge performance-${performanceScore.level}`;
                    performanceBadge.textContent = `${performanceScore.icon} ${performanceScore.text}`;
                    performanceBadge.classList.add('updated');
                }
            }
        });
    }

    renderVideoCards(videos) {
        this.results.innerHTML = '';
        
        videos.forEach((video, index) => {
            const card = this.createVideoCard(video);
            card.style.animationDelay = `${index * 0.1}s`;
            this.results.appendChild(card);
        });

        console.log('✅ Rendered', videos.length, 'video cards');
    }

    createVideoCard(video) {
        const card = document.createElement('div');
        card.className = 'video-card';
        card.setAttribute('data-video-id', video.videoId);
        card.setAttribute('data-channel-id', video.uploaderId || video.channelId);

        card.innerHTML = `
            <img src="${video.thumbnail}" alt="${video.title}" class="video-thumbnail">
            <div class="video-info">
                <a href="${video.url}" target="_blank" class="video-title" title="${video.title}">
                    ${this.truncateText(video.title, 80)}
                </a>
                <div class="video-stats">
                    조회수 ${this.formatNumber(video.views)}회 · ${video.uploadDateFormatted || '날짜 불명'}
                </div>
                <div class="channel-info">
                    <span class="channel-name">${video.uploader || '채널 불명'}</span>
                    <div class="subscribers-info loading">
                        구독자 정보 로딩 중...
                    </div>
                </div>
                <div class="performance-badge loading">
                    성과 분석 중
                </div>
            </div>
        `;

        return card;
    }

    calculatePerformance(views, subscribers) {
        const ratio = views / Math.max(subscribers, 1);

        if (ratio >= 5.0) {
            return { level: 'viral', icon: '🔥', text: '최상위' };
        }
        if (ratio >= 2.0) {
            return { level: 'excellent', icon: '🚀', text: '최고' };
        }
        if (ratio >= 1.0) {
            return { level: 'great', icon: '⭐', text: '훌륭함' };
        }
        if (ratio >= 0.5) {
            return { level: 'good', icon: '👍', text: '좋음' };
        }
        if (ratio >= 0.1) {
            return { level: 'average', icon: '👌', text: '보통' };
        }
        return { level: 'low', icon: '📉', text: '낮음' };
    }


    showLoading() {
        this.loading.classList.remove('hidden');
        this.searchBtn.disabled = true;
        this.searchBtn.textContent = '검색중...';
    }

    hideLoading() {
        this.loading.classList.add('hidden');
        this.searchBtn.disabled = false;
        this.searchBtn.textContent = '🔍 검색';
    }

    clearResults() {
        this.results.innerHTML = '';
        this.currentResults = [];
        this.currentPage = 0;
        this.hasMoreResults = true;
        this.hideLoadMoreSection();
        this.searchInfo.classList.add('hidden');
    }

    showError(title, message) {
        this.hideLoading();
        this.results.innerHTML = `
            <div class="error-message">
                <div class="error-icon">⚠️</div>
                <h3>${title}</h3>
                <p>${message}</p>
                <button onclick="location.reload()" class="retry-btn">다시 시도</button>
            </div>
        `;
    }

    formatNumber(num) {
        if (typeof num !== 'number') return '0';
        return num.toLocaleString('ko-KR');
    }

    truncateText(text, maxLength) {
        if (!text || text.length <= maxLength) return text;
        return text.substring(0, maxLength - 3) + '...';
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new YouTubeSearchApp();
});
