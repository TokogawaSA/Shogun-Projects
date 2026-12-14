module.exports = {
  apps: [
    {
      name: 'shogun-backend',
      script: './dist/server.js',
      cwd: './server',
      env: {
        NODE_ENV: 'production',
        PORT: 5000,
      },
    },
  ],
};
