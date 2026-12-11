import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './index.css';
import { bootstrapAuthSession, useAuthStore } from '@/store/useAuthStore';
import { bootstrapData, setSyncMode, startSyncWatcher } from '@/lib/dataSync';
import { loadSiteContent } from '@/lib/siteContentSync';
import { initTheme } from '@/store/useThemeStore';

// Resolve light/dark before the first interaction (the inline <head> script
// already applied the stored choice, this also follows later OS changes).
initTheme();

// Reconnect the portal to Supabase before rendering interactions: restore any
// signed-in session, start the local -> server write-through watcher, and pull
// the signed-in user's visible data. When Supabase is not configured the app
// keeps working entirely from its bundled demo dataset.
if (useAuthStore.getState().isAuthenticated) {
  setSyncMode('auth');
} else {
  setSyncMode('anon');
}
startSyncWatcher();

const initialUser = useAuthStore.getState().user;
if (initialUser?.id) void bootstrapData(initialUser.id);
void bootstrapAuthSession();
void loadSiteContent();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <App />
    </BrowserRouter>
  </StrictMode>,
);

// Register the app-shell service worker in production only, so previously
// downloaded learning material and assignment drafts can be used on weak or
// intermittent connections. Development keeps Vite's HMR untouched.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* offline support is progressive; the portal works without it */
    });
  });
}
