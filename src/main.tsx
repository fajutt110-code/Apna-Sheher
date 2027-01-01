import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';
import {installPullToRefreshBlocker} from './utils/noPullRefresh';

installPullToRefreshBlocker();

const isNativeApp =
  typeof window !== 'undefined' &&
  Boolean(
    (window as unknown as {Capacitor?: {isNativePlatform?: () => boolean}})
      .Capacitor?.isNativePlatform?.()
  );

if (typeof window !== 'undefined' && !isNativeApp && 'serviceWorker' in navigator) {
  try {
    registerSW({immediate: true});
  } catch {
    // WebView may disable service workers; bundled assets remain offline-ready
  }
}

createRoot(document.getElementById('root')!).render(<App />);
