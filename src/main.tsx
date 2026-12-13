import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/public-sans';
import App from './App';
import { requestPersistentStorage } from './services/storagePersistence';
import './index.css';
import { watchSystemTheme } from './shared/theme';

watchSystemTheme();
void requestPersistentStorage();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
