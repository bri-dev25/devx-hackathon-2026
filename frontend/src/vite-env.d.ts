/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly CARDANO_NETWORK?: string;
  readonly DEMETER_API_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
