import { useSyncExternalStore } from 'react';

export type Screen = 'landing' | 'about';

export const ROUTES = {
  landing: '/',
  about: '/about',
} as const;

function normalizePath(path: string): string {
  const trimmed = path.replace(/\/+$/, '');
  return trimmed || ROUTES.landing;
}

export function screenFromPath(path: string): Screen {
  return normalizePath(path) === ROUTES.about ? 'about' : 'landing';
}

function currentPath(): string {
  if (typeof window === 'undefined') return ROUTES.landing;
  return normalizePath(window.location.pathname);
}

/**
 * Навигация по экранам без полноценного роутера (ADR-2):
 * pushState меняет URL, а hash-якоря остаются обычными ссылками.
 */
export function navigate(path: string): void {
  if (typeof window === 'undefined') return;
  const target = normalizePath(path);

  if (currentPath() === target) {
    window.dispatchEvent(new PopStateEvent('popstate'));
    return;
  }

  window.history.pushState({}, '', target);
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo(0, 0);
}

function subscribe(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  // hashchange тоже меняет URL, поэтому экран должен перечитаться и по нему.
  window.addEventListener('popstate', onStoreChange);
  window.addEventListener('hashchange', onStoreChange);
  return () => {
    window.removeEventListener('popstate', onStoreChange);
    window.removeEventListener('hashchange', onStoreChange);
  };
}

export function useScreen(): Screen {
  const path = useSyncExternalStore(subscribe, currentPath, () => ROUTES.landing);
  return screenFromPath(path);
}

/** Прокрутка к элементу по hash: якоря на главной и «назад» в браузере (F-12). */
export function scrollToHash(hash: string): void {
  if (typeof window === 'undefined' || !hash) return;
  const element = document.getElementById(hash.replace(/^#/, ''));
  element?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
