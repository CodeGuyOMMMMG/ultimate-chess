import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, HashRouter } from 'react-router-dom';
import App from './App';
import './styles/global.css';
import './styles/ui.css';

// Served by the game server: clean URLs (/play).
// Opened as a local file: hash URLs (#/play), because file:// cannot navigate
// to virtual paths like /online (the browser would look for C:\online).
const isWeb = /^https?:$/.test(window.location.protocol);
const Router = isWeb ? BrowserRouter : HashRouter;

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Router>
      <App />
    </Router>
  </React.StrictMode>,
);
