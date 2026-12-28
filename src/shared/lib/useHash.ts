import { useSyncExternalStore } from 'react';

function subscribe(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('hashchange', onStoreChange);
  window.addEventListener('popstate', onStoreChange);
  return () => {
    window.removeEventListener('hashchange', onStoreChange);
    window.removeEventListener('popstate', onStoreChange);
  };
}

function currentHash(): string {
  if (typeof window === 'undefined') return '';
  return window.location.hash;
}

export function useHash(): string {
  return useSyncExternalStore(subscribe, currentHash, () => '');
}
