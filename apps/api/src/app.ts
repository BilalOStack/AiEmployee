import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { requestContext } from './middleware/requestContext.js';

// Feature routers — each follows routes -> controller -> service -> repository.
import { authRouter } from './features/auth/auth.routes.js';
import { userRouter } from './features/auth/user.routes.js';
import { employeeRouter } from './features/employees/employee.routes.js';
import { departmentRouter } from './features/employees/department.routes.js';
import { attendanceRouter } from './features/attendance/attendance.routes.js';
import { leaveRouter } from './features/leave/leave.routes.js';
import { contractRouter } from './features/contracts/contract.routes.js';
import { notificationRouter } from './features/notifications/notification.routes.js';
import { aiRouter } from './features/ai/ai.routes.js';
import { analyticsRouter } from './features/analytics/analytics.routes.js';
import { auditRouter } from './features/audit/audit.routes.js';

export function createApp(): Express {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(helmet());
  app.use(
    cors({
      origin: env.CLIENT_ORIGIN,
      credentials: true,
    }),
  );
  app.use(compression());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());
  app.use(requestContext);

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', uptime: process.uptime() });
  });

  app.use('/api', apiLimiter);
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/users', userRouter);
  app.use('/api/v1/employees', employeeRouter);
  app.use('/api/v1/departments', departmentRouter);
  app.use('/api/v1/attendance', attendanceRouter);
  app.use('/api/v1/leave', leaveRouter);
  app.use('/api/v1/contracts', contractRouter);
  app.use('/api/v1/notifications', notificationRouter);
  app.use('/api/v1/ai', aiRouter);
  app.use('/api/v1/analytics', analyticsRouter);
  app.use('/api/v1/audit', auditRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
