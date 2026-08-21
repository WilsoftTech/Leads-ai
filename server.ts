import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { createExpressApp } from './src/server/app';
import { validateEnvironment } from './src/server/config/env';
import { assertDatabaseConnectionInProduction } from './src/server/db/client';

async function startServer() {
  // Validate critical security and database environment variables
  validateEnvironment();

  // In production mode, verify PostgreSQL is available and fail clearly if unreachable
  await assertDatabaseConnectionInProduction();

  const app = createExpressApp();
  const PORT = 3000;

  // Vite Middleware (Development) / Static Files (Production)
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🎙️ Boona Sales AI Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal Server Boot Error:', err);
  process.exit(1);
});
