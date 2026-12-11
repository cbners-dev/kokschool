import { supabase } from '@/lib/supabase';
import { SEED_SITE_CONTENT, SITE_SECTIONS, type SiteContent, type SiteSection } from '@/data/siteContent';
import { useSiteContentStore } from '@/store/useSiteContentStore';

/**
 * Public website content bridge.
 *
 * Reads are intentionally open (RLS exposes only the `siteContent` collection
 * to anonymous visitors). Writes are limited to administrators by the database,
 * so the CMS cannot be used to publish as any other role.
 */

const COLLECTION = 'siteContent';

type Row = { record_id: string; data: unknown };

function isSection(value: string): value is SiteSection {
  return (SITE_SECTIONS as readonly string[]).includes(value);
}

export async function loadSiteContent(): Promise<void> {
  if (!supabase) {
    useSiteContentStore.getState().hydrate({});
    return;
  }

  try {
    const { data, error } = await supabase
      .from('documents')
      .select('record_id, data')
      .eq('collection', COLLECTION);

    if (error) {
      console.warn('[site-content] could not load published content:', error.message);
      useSiteContentStore.getState().hydrate({});
      return;
    }

    const patch: Partial<SiteContent> = {};
    for (const row of (data ?? []) as Row[]) {
      if (isSection(row.record_id) && row.data) {
        // Sections are arrays except `settings`; only accept the same shape as
        // the bundled seed so a malformed row cannot break the public site.
        const expected = SEED_SITE_CONTENT[row.record_id];
        const valid = Array.isArray(expected)
          ? Array.isArray(row.data)
          : typeof row.data === 'object' && row.data !== null && !Array.isArray(row.data);
        if (valid) {
          (patch as Record<string, unknown>)[row.record_id] = row.data;
        }
      }
    }
    useSiteContentStore.getState().hydrate(patch);
  } catch (error) {
    console.warn('[site-content] load failed:', error);
    useSiteContentStore.getState().hydrate({});
  }
}

export async function saveSiteSection<K extends SiteSection>(
  section: K,
  value: SiteContent[K],
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'Supabase is not configured for this build.' };

  const { error } = await supabase.from('documents').upsert(
    {
      collection: COLLECTION,
      record_id: section,
      division: null,
      owner_ids: [],
      data: value,
    },
    { onConflict: 'collection,record_id' },
  );

  if (error) {
    console.warn(`[site-content] could not publish ${section}:`, error.message);
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function publishSiteContent(
  content: SiteContent,
): Promise<{ ok: boolean; error?: string }> {
  const results = await Promise.all(
    SITE_SECTIONS.map((section) => saveSiteSection(section, content[section])),
  );
  const failure = results.find((result) => !result.ok);
  return failure ?? { ok: true };
}
