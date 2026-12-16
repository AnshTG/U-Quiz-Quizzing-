
import React from 'react';
import ReactDOM from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { initGlobalClickEffects } from './services/clickEffects';

// Initialize smooth universal click transitions and radial feedback
initGlobalClickEffects();

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onOfflineReady() {
      try {
        localStorage.setItem('uquiz_sw_offline_ready', 'true');
      } catch {}
      window.dispatchEvent(new CustomEvent('uquiz:sw-offline-ready'));
    },
    onRegisterError(error) {
      console.warn('Service worker registration notice:', error);
    },
  });
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Could not find root element to mount to');
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

