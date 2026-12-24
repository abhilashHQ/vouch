import type { Tenant } from '@tarebox/db';

declare global {
  namespace Express {
    interface Request {
      tenant: Tenant;
    }
  }
}
