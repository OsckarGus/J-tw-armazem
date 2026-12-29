import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './index.css';
import { GameProvider } from './store/GameProvider';
import { UIProvider } from './store/UIContext';
import App from './App';

registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GameProvider>
      <UIProvider>
        <App />
      </UIProvider>
    </GameProvider>
  </StrictMode>,
);
