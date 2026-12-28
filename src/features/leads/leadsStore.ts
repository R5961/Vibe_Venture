import { useSyncExternalStore } from 'react';
import {
  LEADS_STORAGE_KEY,
  isStorageAvailable,
  leadsRepository,
  type Lead,
} from './leadsRepository';

const LEADS_CHANGED_EVENT = 'vibe-venture:leads-changed';

export interface LeadsSnapshot {
  items: Lead[];
  storageAvailable: boolean;
}

let snapshot: LeadsSnapshot = { items: [], storageAvailable: true };
let cachedKey: string | null | undefined;

function computeKey(): string {
  try {
    return window.localStorage.getItem(LEADS_STORAGE_KEY) ?? '∅';
  } catch {
    return '∅';
  }
}

function getSnapshot(): LeadsSnapshot {
  const key = computeKey();
  if (key !== cachedKey) {
    cachedKey = key;
    snapshot = {
      items: leadsRepository.list(),
      storageAvailable: isStorageAvailable(),
    };
  }
  return snapshot;
}

function getServerSnapshot(): LeadsSnapshot {
  return { items: [], storageAvailable: true };
}

function subscribe(onStoreChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === LEADS_STORAGE_KEY) onStoreChange();
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener(LEADS_CHANGED_EVENT, onStoreChange);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(LEADS_CHANGED_EVENT, onStoreChange);
  };
}

/** Сообщить подписчикам, что заявки изменились (после add/remove в этой вкладке). */
export function notifyLeadsChanged(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(LEADS_CHANGED_EVENT));
}

/** Подписка на заявки в localStorage: своя вкладка — через событие, чужая — через `storage`. */
export function useLeads(): LeadsSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
