require('dotenv').config();

const config = {
    server: {
        port: process.env.PORT || 3000,
        env: process.env.NODE_ENV || 'development'
    },
    youtube: {
        apiKey: process.env.YOUTUBE_API_KEY,
        baseUrl: 'https://www.googleapis.com/youtube/v3'
    },
    ytdlp: {
        path: process.env.YTDLP_PATH || 'yt-dlp'
    }
};

module.exports = config;
