import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import { App } from './App';
import { MiniWidgetApp } from './components/MiniWidgetApp';

const isWidgetWindow = new URLSearchParams(window.location.search).get('window') === 'widget';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {isWidgetWindow ? <MiniWidgetApp /> : <App />}
  </React.StrictMode>
);
