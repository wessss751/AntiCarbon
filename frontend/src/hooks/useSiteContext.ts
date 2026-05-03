import { useEffect } from 'react';

import { useQuery } from '@tanstack/react-query';

import { listSites } from '../api/sites';
import { useSiteStore } from '../stores/siteStore';
import { useAuth } from './useAuth';

export function useSiteContext() {
  const { isAuthenticated } = useAuth();
  const { selectedSiteId, setSelectedSite } = useSiteStore();

  const sitesQuery = useQuery({
    queryKey: ['sites'],
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000,
    queryFn: listSites,
  });

  const sites = sitesQuery.data ?? [];
  const selectedSite = sites.find((site) => site.id === selectedSiteId) ?? null;

  useEffect(() => {
    if (sitesQuery.isLoading || sitesQuery.isFetching) {
      return;
    }

    if (!sites.length) {
      if (selectedSiteId !== null) {
        setSelectedSite(null);
      }
      return;
    }

    if (!selectedSiteId || !sites.some((site) => site.id === selectedSiteId)) {
      setSelectedSite(sites[0].id);
    }
  }, [selectedSiteId, setSelectedSite, sites, sitesQuery.isFetching, sitesQuery.isLoading]);

  return {
    sites,
    sitesQuery,
    selectedSiteId,
    selectedSite,
    setSelectedSite,
  };
}
