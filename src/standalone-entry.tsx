import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { installPullToRefreshBlocker } from './utils/noPullRefresh';

installPullToRefreshBlocker();

createRoot(document.getElementById('root')!).render(<App />);
