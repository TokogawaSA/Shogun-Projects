module.exports = {
  apps: [
    {
      name: 'shogun-unified',
      script: './dist/index.js',
      cwd: './server',
      node_args: '--max-old-space-size=1024',
      max_memory_restart: '1G',
      kill_timeout: 12000,
      env: {
        NODE_ENV: 'production',
        PORT: 5000,
        TZ: 'Africa/Johannesburg',
        DEFAULT_TIMEZONE: 'Africa/Johannesburg',
        CLIENT_DIST_PATH: '../dist',
        RUN_WORKERS_IN_PROCESS: 'true',
        WORKER_CONCURRENCY: 2,
      },
    },
  ],
};
