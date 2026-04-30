import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface SiteStoreState {
  selectedSiteId: number | null;
  setSelectedSite: (siteId: number | null) => void;
}

export const useSiteStore = create<SiteStoreState>()(
  persist(
    (set) => ({
      selectedSiteId: null,
      setSelectedSite: (selectedSiteId) => set({ selectedSiteId }),
    }),
    {
      name: 'anticarbon-site-store',
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
