import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { defineConfig } from 'vitest/config';

/** Proíbe a página de falar com qualquer servidor: os casos não têm por onde sair do aparelho. */
const CSP = [
  "default-src 'none'", "script-src 'unsafe-inline'", "style-src 'unsafe-inline'", "img-src 'self' data:",
  "manifest-src 'self'", "worker-src 'self'", "connect-src 'none'", "form-action 'none'", "base-uri 'none'",
].join('; ');

function semRede(): Plugin {
  return {
    name: 'sem-rede',
    apply: 'build',
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' },
    ],
  };
}

/** Dá ao cache offline um nome que muda a cada versão do programa. */
function cacheComVersao(): Plugin {
  return {
    name: 'cache-com-versao',
    apply: 'build',
    closeBundle() {
      const hash = createHash('sha256').update(readFileSync('dist/index.html')).digest('hex').slice(0, 12);
      writeFileSync('dist/sw.js', readFileSync('public/sw.js', 'utf8').replace('__VERSAO__', hash));
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), semRede(), viteSingleFile(), cacheComVersao()],
  build: { target: 'es2022' },
  test: { environment: 'node' },
});
