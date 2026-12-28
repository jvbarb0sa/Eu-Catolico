import { defineConfig } from 'vite';

// base relativa: o mesmo pacote roda no navegador e dentro do app iOS/Android.
export default defineConfig({ base: './', build: { target: 'es2022', assetsInlineLimit: 0 } });
