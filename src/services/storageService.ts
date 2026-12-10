import {
  createDefaultZones,
  createDemoRevisionBundle,
  createId,
  formatDateRu,
  getTodayIsoDate,
  syncCatalogAcrossZones,
} from '../data/defaults';
import { RevisionBundle } from '../types/inventory';

const STORAGE_KEY_REVISIONS = 'revision_builder_revisions_v1';
const STORAGE_KEY_ACTIVE_ID = 'revision_builder_active_id_v1';

/**
 * Repository interface designed for easy swap from localStorage to Supabase.
 */
export interface IRevisionRepository {
  listBundles(): RevisionBundle[];
  getActiveRevisionId(): string | null;
  setActiveRevisionId(revisionId: string): void;
  saveBundle(bundle: RevisionBundle): void;
  deleteRevision(revisionId: string): void;
  createNewRevision(options?: {
    dateIso?: string;
    venueName?: string;
    copyZonesFrom?: RevisionBundle;
  }): RevisionBundle;
}

class LocalStorageRevisionRepository implements IRevisionRepository {
  private readAll(): RevisionBundle[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_REVISIONS);
      if (!raw) {
        const demo = createDemoRevisionBundle();
        this.writeAll([demo]);
        this.setActiveRevisionId(demo.revision.id);
        return [demo];
      }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        const demo = createDemoRevisionBundle();
        this.writeAll([demo]);
        this.setActiveRevisionId(demo.revision.id);
        return [demo];
      }
      // Ensure stored bundles respect catalog-across-zones invariant
      return (parsed as RevisionBundle[]).map((b) => syncCatalogAcrossZones(b));
    } catch {
      const demo = createDemoRevisionBundle();
      return [demo];
    }
  }

  private writeAll(bundles: RevisionBundle[]): void {
    try {
      localStorage.setItem(STORAGE_KEY_REVISIONS, JSON.stringify(bundles));
    } catch (err) {
      console.error('Failed to persist revisions to localStorage:', err);
    }
  }

  listBundles(): RevisionBundle[] {
    return this.readAll();
  }

  getActiveRevisionId(): string | null {
    try {
      return localStorage.getItem(STORAGE_KEY_ACTIVE_ID);
    } catch {
      return null;
    }
  }

  setActiveRevisionId(revisionId: string): void {
    try {
      localStorage.setItem(STORAGE_KEY_ACTIVE_ID, revisionId);
    } catch {
      // Ignore storage quota errors on preference key
    }
  }

  saveBundle(bundle: RevisionBundle): void {
    const all = this.readAll();
    const index = all.findIndex((b) => b.revision.id === bundle.revision.id);
    const updated: RevisionBundle = {
      ...bundle,
      revision: {
        ...bundle.revision,
        updated_at: new Date().toISOString(),
      },
    };
    if (index >= 0) {
      all[index] = updated;
    } else {
      all.unshift(updated);
    }
    this.writeAll(all);
  }

  deleteRevision(revisionId: string): void {
    const all = this.readAll().filter((b) => b.revision.id !== revisionId);
    if (all.length === 0) {
      const fresh = this.createNewRevision();
      this.setActiveRevisionId(fresh.revision.id);
      return;
    }
    this.writeAll(all);
    if (this.getActiveRevisionId() === revisionId) {
      this.setActiveRevisionId(all[0].revision.id);
    }
  }

  createNewRevision(options?: {
    dateIso?: string;
    venueName?: string;
    copyZonesFrom?: RevisionBundle;
  }): RevisionBundle {
    const now = new Date().toISOString();
    const dateIso = options?.dateIso || getTodayIsoDate();
    const revisionId = createId('rev');

    const zones = options?.copyZonesFrom
      ? options.copyZonesFrom.zones.map((z, idx) => ({
          id: createId('zone'),
          revision_id: revisionId,
          name: z.name,
          sort_order: idx,
          is_default_fallback: z.is_default_fallback,
          created_at: now,
        }))
      : createDefaultZones(revisionId, now);

    const newBundle: RevisionBundle = {
      revision: {
        id: revisionId,
        title: `Ревизия от ${formatDateRu(dateIso)}`,
        revision_date: dateIso,
        venue_name:
          options?.venueName?.trim() || options?.copyZonesFrom?.revision.venue_name || 'Бар & Кухня',
        saved_at: null,
        created_at: now,
        updated_at: now,
      },
      zones,
      items: [],
    };

    const all = this.readAll();
    all.unshift(newBundle);
    this.writeAll(all);
    this.setActiveRevisionId(revisionId);
    return newBundle;
  }
}

export const revisionRepository: IRevisionRepository = new LocalStorageRevisionRepository();
