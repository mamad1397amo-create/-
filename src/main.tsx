import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { applyTheme, loadTheme } from './lib/theme.ts';
import App from './App.tsx';
import './index.css';

applyTheme(loadTheme());
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(<App />);
