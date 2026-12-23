import { taskEndpoints } from '../tasks/task.endpoints.ts';
import type { Endpoint } from './endpoint.ts';
import { healthEndpoint } from './health.endpoint.ts';

/** Every endpoint of the service. A new one is added here and in docs/api.md. */
export const endpoints: readonly Endpoint[] = [healthEndpoint, ...taskEndpoints];
