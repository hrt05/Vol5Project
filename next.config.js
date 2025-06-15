/** @type {import('next').NextConfig} */
const nextConfig = {
  webpack: (config) => {
    config.watchOptions = {
      poll: 1000, // 1秒ごとにファイル変更をチェック
      aggregateTimeout: 300,
    };
    return config;
  },
};

export default nextConfig;