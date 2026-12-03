import { createRoot } from 'react-dom/client';
import Practice from '../Practice';
import '../style.css';

const container = document.getElementById('root');
if (container) createRoot(container).render(
  <main className="homePage nefPage"><Practice /></main>,
);
