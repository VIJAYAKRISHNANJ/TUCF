/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Optional full API address for a deployed build, e.g. https://api.example.com */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
