import React from 'react';
import ReactDOM from 'react-dom/client';
import { OfflineApp } from './offline/OfflineApp';
import './styles/global.css';
import './styles/ui.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <OfflineApp />
  </React.StrictMode>,
);
