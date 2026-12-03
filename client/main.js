// 진입점
import './styles/main.css';
import { App } from './App.js';

const app = new App();
if (import.meta.env.DEV) window.__app = app;
