/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly CARDANO_NETWORK?: string;
  readonly VITE_APP_MODE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
