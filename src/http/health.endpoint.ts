import { endpoint } from './endpoint.ts';

export const healthEndpoint = endpoint({
  method: 'get',
  path: '/health',
  summary: 'Tell whether the service and its database work',
  handle: async (_request, { health }) => {
    const ok = await health();
    return { status: ok ? 200 : 503, body: { ok } };
  },
});
