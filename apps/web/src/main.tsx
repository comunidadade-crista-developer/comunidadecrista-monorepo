import { RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { router } from './app/router';
import { useTheme } from './lib/hooks/useTheme';
import './styles/globals.css';

function ThemeInit() {
  useTheme();
  return null;
}

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('#root not found');

createRoot(rootEl).render(
  <StrictMode>
    <ThemeInit />
    <RouterProvider router={router} />
  </StrictMode>,
);