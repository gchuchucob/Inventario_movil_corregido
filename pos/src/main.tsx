import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { loadBackend } from './services/backend';
import './index.css';

loadBackend().then(backend => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App backend={backend} />
    </StrictMode>
  );
});
