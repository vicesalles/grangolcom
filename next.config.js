const { i18n } = require('./next-i18next.config');

module.exports = {
  i18n,
  async redirects() {
    // Legacy team slugs from the v1 data model (see scripts/sync-clubs.js LEGACY_ID_MAP)
    return [
      { source: '/teams/miner', destination: '/teams/miners', permanent: true },
      { source: '/teams/dos_fars', destination: '/teams/dosfars', permanent: true },
      { source: '/teams/nou_vapor', destination: '/teams/nouvapor', permanent: true },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'gafrmmszazh98sh9.public.blob.vercel-storage.com',
        port: '',
      },
    ],
  },
};

  
