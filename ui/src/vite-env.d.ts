/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "1": answer API calls in the browser (api/mock.ts) instead of calling the service. */
  readonly VITE_MOCK?: string
}
