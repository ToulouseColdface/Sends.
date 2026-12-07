const path = require('path');
const express = require('express');
const { initDb } = require('./db');
const apiRouter = require('./routes/api');

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';

async function startServer() {
  const { dbPath } = await initDb();
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  // API routes
  app.use('/api', apiRouter);

  // Static frontend assets
  const publicDir = path.join(__dirname, '..', 'public');
  app.use(express.static(publicDir, { extensions: ['html'] }));

  // SPA fallback for non-API routes
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api')) {
      return res.status(404).json({ error: 'API 接口不存在' });
    }
    res.sendFile(path.join(publicDir, 'index.html'));
  });

  // Global JSON error handler
  app.use((err, req, res, next) => {
    console.error('[SENDS Error]', err);
    res.status(500).json({ error: '服务器内部错误，请稍后重试。' });
  });

  app.listen(PORT, HOST, () => {
    console.log(`SENDS server running at http://${HOST}:${PORT}`);
    console.log(`SQLite database ready at ${dbPath}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to initialize SENDS server:', err);
  process.exit(1);
});
