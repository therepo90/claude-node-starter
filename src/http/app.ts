import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { HttpError, type Services } from './endpoint.ts';
import { endpoints } from './endpoints.ts';

export function createApp(services: Services): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  for (const { method, path, body: schema, handle } of endpoints) {
    app[method](path, async (req: Request, res: Response) => {
      const body = schema?.safeParse(req.body);
      if (body && !body.success) {
        res.status(400).json({ error: 'Wrong body', details: body.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) });
        return;
      }
      const answer = await handle({ params: req.params as Record<string, string>, body: body?.data }, services);
      res.status(answer.status).json(answer.body);
    });
  }

  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'Not found' });
  });
  app.use(async (err: unknown, req: Request, res: Response, _next: NextFunction) => {
    const status = (err as { status?: unknown }).status;
    if (err instanceof HttpError || (typeof status === 'number' && status >= 400 && status < 500)) {
      res.status(status as number).json({ error: (err as Error).message });
      return;
    }
    const message = err instanceof Error ? err.message : String(err);
    console.error(`${req.method} ${req.path} failed: ${message}`);
    // the error may be the database itself; then the log line above has to do
    await services.recordError(`${req.method} ${req.route?.path ?? req.path}`, message).catch(() => {});
    res.status(500).json({ error: 'Internal error' });
  });
  return app;
}
