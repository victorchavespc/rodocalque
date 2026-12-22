import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import './estilo.css';

createRoot(document.getElementById('app')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Só quando servido como site (não no arquivo aberto direto): guarda o programa para abrir sem internet.
if (import.meta.env.PROD && location.protocol.startsWith('http') && 'serviceWorker' in navigator)
  navigator.serviceWorker.register('./sw.js').catch(() => {});
