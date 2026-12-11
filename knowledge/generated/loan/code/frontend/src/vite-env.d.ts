/// <reference types="vite/client" />
/* Implements: TC-01 */

interface ImportMetaEnv {
  /** Optional absolute API base URL; defaults to the same-origin '/api/v1' (proxied by Vite in dev). */
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
