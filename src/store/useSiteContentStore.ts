import { create } from 'zustand';
import {
  SEED_SITE_CONTENT,
  type SiteContent,
  type SiteSection,
} from '@/data/siteContent';

interface SiteContentState {
  content: SiteContent;
  loaded: boolean;
  hydrate: (sections: Partial<SiteContent>) => void;
  updateSection: <K extends SiteSection>(section: K, value: SiteContent[K]) => void;
  replaceAll: (content: SiteContent) => void;
  reset: () => void;
}

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

export const useSiteContentStore = create<SiteContentState>((set) => ({
  content: clone(SEED_SITE_CONTENT),
  loaded: false,
  hydrate: (sections) =>
    set((state) => ({
      content: { ...state.content, ...sections },
      loaded: true,
    })),
  updateSection: (section, value) =>
    set((state) => ({
      content: { ...state.content, [section]: value },
    })),
  replaceAll: (content) => set({ content, loaded: true }),
  reset: () => set({ content: clone(SEED_SITE_CONTENT), loaded: false }),
}));
