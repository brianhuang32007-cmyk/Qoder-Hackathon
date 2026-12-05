/**
 * Web entry point. Written by the architect. Mounts <App /> from App.tsx,
 * which the frontend-design agent owns (router + AppShell).
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('Missing #root element in index.html');

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
