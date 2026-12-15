import { createRoot } from 'react-dom/client';
import { ArabicProvider } from 'arabic-rtl-ui-kit';
import 'arabic-rtl-ui-kit/styles.css';
import App from './App';
import './styles.css';

// الاتجاه والأرقام بيتظبطوا مرة واحدة على الشجرة كلها من المكتبة، مش صفحة صفحة.
createRoot(document.getElementById('root') as HTMLElement).render(
  <ArabicProvider numerals="arabic-indic" calendar="both">
    <App />
  </ArabicProvider>,
);
