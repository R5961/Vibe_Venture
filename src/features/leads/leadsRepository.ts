/**
 * Хранилище заявок. Единственное место, которое знает, где лежат заявки
 * (граница домена, ADR-1). При переходе на реальный API меняется только этот модуль.
 */

export const LEADS_STORAGE_KEY = 'vibe-venture:leads';

export type LeadStage = 'idea' | 'prototype' | 'mvp';

export interface Lead {
  id: string;
  createdAt: string;
  name: string;
  email: string;
  project: string;
  stage: LeadStage;
  link: string;
  description: string;
  status: 'sent';
}

export type LeadDraft = Omit<Lead, 'id' | 'createdAt' | 'status'>;

/** Storage недоступен (приватный режим, запрет в настройках). */
export class StorageUnavailableError extends Error {
  constructor() {
    super('localStorage недоступен');
    this.name = 'StorageUnavailableError';
  }
}

export interface LeadsRepository {
  list(): Lead[];
  add(draft: LeadDraft): Lead;
  remove(id: string): void;
}

function isLead(value: unknown): value is Lead {
  if (typeof value !== 'object' || value === null) return false;
  const lead = value as Record<string, unknown>;
  return (
    typeof lead.id === 'string' &&
    typeof lead.createdAt === 'string' &&
    typeof lead.name === 'string' &&
    typeof lead.email === 'string' &&
    typeof lead.project === 'string' &&
    typeof lead.stage === 'string' &&
    typeof lead.link === 'string' &&
    typeof lead.description === 'string' &&
    lead.status === 'sent'
  );
}

function getStorage(): Storage {
  if (typeof window === 'undefined') throw new StorageUnavailableError();
  try {
    const storage = window.localStorage;
    if (!storage) throw new StorageUnavailableError();
    return storage;
  } catch {
    throw new StorageUnavailableError();
  }
}

/** Битый JSON или чужие данные не должны ронять страницу (N-08). */
export function parseLeads(raw: string | null): Lead[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isLead);
  } catch {
    return [];
  }
}

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `lead-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function writeLeads(leads: Lead[]): void {
  const storage = getStorage();
  try {
    storage.setItem(LEADS_STORAGE_KEY, JSON.stringify(leads));
  } catch {
    throw new StorageUnavailableError();
  }
}

function readLeads(): Lead[] {
  const storage = getStorage();
  try {
    return parseLeads(storage.getItem(LEADS_STORAGE_KEY));
  } catch {
    throw new StorageUnavailableError();
  }
}

export const leadsRepository: LeadsRepository = {
  list() {
    try {
      return readLeads();
    } catch {
      return [];
    }
  },

  add(draft) {
    const lead: Lead = {
      ...draft,
      id: createId(),
      createdAt: new Date().toISOString(),
      status: 'sent',
    };
    const leads = [...readLeads(), lead];
    writeLeads(leads);
    return lead;
  },

  remove(id) {
    const leads = readLeads().filter((lead) => lead.id !== id);
    writeLeads(leads);
  },
};

/** Проверка доступности хранилища для предупреждения в интерфейсе. */
export function isStorageAvailable(): boolean {
  try {
    const storage = getStorage();
    const probe = '__vibe-venture-probe__';
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}
