import type { Role } from '../shared/constants';
import type { Db, Dialect } from './db/types';

/** Values injected per request (by the worker entry or the local Node server). */
export interface AppBindings {
  db: Db;
  dialect: Dialect;
  /** Secret for one-off setup endpoints (migrate/seed). Unset = endpoints disabled. */
  setupToken?: string;
  /** Allows resetting demo data from the admin UI and protects the shared demo accounts. */
  demoMode: boolean;
  /** `Secure` cookies require HTTPS; disabled only for local http://localhost. */
  secureCookies: boolean;
}

export interface SessionUser {
  id: number;
  name: string;
  email: string;
  role: Role;
  /** Work unit; always set for `opd` (it limits what they see and report), usually null for other roles. */
  unit_id: number | null;
  unit_name: string | null;
}

export type AppEnv = {
  Variables: {
    bindings: AppBindings;
    /** Set by requireAuth, or by optionalAuth when a valid session cookie is present. */
    user: SessionUser;
    sessionId: string;
  };
};
