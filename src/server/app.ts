import express, { Express } from 'express';
import cookieParser from 'cookie-parser';
import { authRouter } from './routes/auth.router';
import { healthRouter } from './routes/health.router';
import { usersRouter } from './routes/users.router';
import { companiesRouter } from './routes/companies.router';
import { contactsRouter } from './routes/contacts.router';
import { leadsRouter } from './routes/leads.router';
import { activitiesRouter } from './routes/activities.router';
import { salesRouter } from './routes/sales.router';
import { radarRouter } from './routes/radar.router';
import { analyticsRouter } from './routes/analytics.router';
import { experimentsRouter } from './routes/experiments.router';
import { knowledgeRouter } from './routes/knowledge.router';
import { forecastRouter } from './routes/forecast.router';
import { automationRouter } from './routes/automation.router';
import { retentionRouter } from './routes/retention.router';
import { economicsRouter } from './routes/economics.router';
import { strategyRouter } from './routes/strategy.router';
import { commandCenterRouter } from './routes/commandCenter.router';
import { planningRouter } from './routes/planning.router';
import { executionRouter } from './routes/execution.router';
import { performanceRouter } from './routes/performance.router';
import { authMiddleware } from './auth/authMiddleware';

export function createExpressApp(): Express {
  const app = express();

  // Global Middlewares
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());
  app.use(authMiddleware);

  // 1. Core API Routes
  app.use('/api/auth', authRouter);
  app.use('/api', healthRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/companies', companiesRouter);
  app.use('/api/contacts', contactsRouter);
  app.use('/api/leads', leadsRouter);
  app.use('/api/activities', activitiesRouter);
  app.use('/api/sales', salesRouter);
  app.use('/api/radar', radarRouter);
  app.use('/api/analytics', analyticsRouter);
  app.use('/api/experiments', experimentsRouter);
  app.use('/api/knowledge', knowledgeRouter);
  app.use('/api/forecast', forecastRouter);
  app.use('/api/automation', automationRouter);
  app.use('/api/revenue-operations', automationRouter);
  app.use('/api/follow-ups', automationRouter);
  app.use('/api/retention', retentionRouter);
  app.use('/api/economics', economicsRouter);
  app.use('/api/strategy', strategyRouter);
  app.use('/api/command-center', commandCenterRouter);
  app.use('/api/executive', commandCenterRouter);
  app.use('/api/planning', planningRouter);
  app.use('/api/commercial-planning', planningRouter);
  app.use('/api/execution', executionRouter);
  app.use('/api/commercial-execution', executionRouter);
  app.use('/api/performance', performanceRouter);
  app.use('/api/commercial-performance', performanceRouter);


  // Catch unhandled API routes with clean JSON error
  app.all('/api/*', (req, res) => {
    res.status(404).json({
      error: 'Not Found',
      message: `API endpoint ${req.method} ${req.path} does not exist.`,
    });
  });

  // Global API Error Handler
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err && (err.name === 'DatabaseUnavailableError' || err.code === 'POSTGRESQL_UNAVAILABLE')) {
      res.status(503).json({
        error: 'ServiceUnavailable',
        code: 'POSTGRESQL_UNAVAILABLE',
        message: 'PostgreSQL database is unavailable in production. Fallback mode is strictly disabled in production.',
        details: err.message,
      });
      return;
    }

    if (err && err.name === 'ConfigurationError') {
      res.status(500).json({
        error: 'ConfigurationError',
        message: err.message,
      });
      return;
    }

    if (res.headersSent) {
      return next(err);
    }

    res.status(500).json({
      error: 'InternalServerError',
      message: err?.message || 'An unexpected error occurred',
    });
  });

  return app;
}
