import { useState } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { MapPinned, Pencil, Plus, Trash2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { listUsers } from '../api/users';
import { createSite, deleteSite, listSites, updateSite } from '../api/sites';
import { PageHeader } from '../components/layout/PageHeader';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { Select } from '../components/ui/Select';
import { Skeleton } from '../components/ui/Skeleton';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../hooks/useAuth';
import { useSiteContext } from '../hooks/useSiteContext';
import type { SiteRead } from '../types';
import { formatDate } from '../utils/formatters';

const siteSchema = z.object({
  name: z.string().min(2, 'Enter a site name'),
  address: z.string().min(5, 'Enter a fuller site address'),
  user_id: z.string().optional(),
});

type SiteFormValues = z.infer<typeof siteSchema>;

function normalizeOwnerId(value?: string): number | undefined {
  if (!value) {
    return undefined;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

export function SiteManagement() {
  const { pushToast } = useToast();
  const { role, user } = useAuth();
  const { selectedSiteId, setSelectedSite } = useSiteContext();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSite, setEditingSite] = useState<SiteRead | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<number | null>(null);

  const isAdmin = role === 'admin';

  const sitesQuery = useQuery({
    queryKey: ['sites'],
    queryFn: listSites,
  });

  const usersQuery = useQuery({
    queryKey: ['sites-management', 'users'],
    enabled: isAdmin,
    retry: false,
    queryFn: listUsers,
  });

  const form = useForm<SiteFormValues>({
    resolver: zodResolver(siteSchema),
    defaultValues: {
      name: '',
      address: '',
      user_id: user?.id ? String(user.id) : '',
    },
  });

  const createMutation = useMutation({
    mutationFn: (values: SiteFormValues) =>
      createSite({
        name: values.name,
        address: values.address,
        user_id: isAdmin ? normalizeOwnerId(values.user_id) : undefined,
      }),
    onSuccess: (site) => {
      sitesQuery.refetch();
      setSelectedSite(site.id);
      setModalOpen(false);
      setEditingSite(null);
      form.reset({
        name: '',
        address: '',
        user_id: user?.id ? String(user.id) : '',
      });
      pushToast({ title: 'Site created', description: 'The site is now available in the workspace selector.', tone: 'success' });
    },
    onError: () => {
      pushToast({ title: 'Unable to create site', description: 'Please review the site details and retry.', tone: 'critical' });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ siteId, values }: { siteId: number; values: SiteFormValues }) =>
      updateSite(siteId, {
        name: values.name,
        address: values.address,
        user_id: isAdmin ? normalizeOwnerId(values.user_id) : undefined,
      }),
    onSuccess: () => {
      sitesQuery.refetch();
      setModalOpen(false);
      setEditingSite(null);
      pushToast({ title: 'Site updated', description: 'The site details have been saved.', tone: 'success' });
    },
    onError: () => {
      pushToast({ title: 'Unable to update site', description: 'Please retry the change.', tone: 'critical' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (siteId: number) => deleteSite(siteId),
    onSuccess: () => {
      sitesQuery.refetch();
      setDeleteCandidate(null);
      if (selectedSiteId) {
        const remainingSites = (sitesQuery.data ?? []).filter((site) => site.id !== selectedSiteId);
        setSelectedSite(remainingSites[0]?.id ?? null);
      }
      pushToast({ title: 'Site removed', description: 'The site and its local selection have been updated.', tone: 'success' });
    },
    onError: () => {
      pushToast({ title: 'Unable to delete site', description: 'Please retry the deletion.', tone: 'critical' });
    },
  });

  const ownerOptions = (usersQuery.data ?? []).map((owner) => ({
    label: `${owner.full_name} (${owner.email})`,
    value: owner.id,
  }));

  const openCreate = () => {
    setEditingSite(null);
    form.reset({
      name: '',
      address: '',
      user_id: user?.id ? String(user.id) : '',
    });
    setModalOpen(true);
  };

  const openEdit = (site: SiteRead) => {
    setEditingSite(site);
    form.reset({
      name: site.name,
      address: site.address,
      user_id: String(site.user_id),
    });
    setModalOpen(true);
  };

  const ownerById = new Map((usersQuery.data ?? []).map((owner) => [owner.id, owner]));

  if (sitesQuery.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-[420px] w-full" />
      </div>
    );
  }

  if (sitesQuery.isError) {
    return <EmptyState title="Sites unavailable" description="The backend could not load your visible sites." tone="error" />;
  }

  const sites = sitesQuery.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sites"
        description="Create, assign, and maintain the physical locations that anchor the telemetry workspace."
        meta={
          <>
            <Badge tone="info">{sites.length} sites</Badge>
            {selectedSiteId ? <Badge tone="success">Current site active</Badge> : <Badge tone="warning">No site selected</Badge>}
          </>
        }
        action={
          <Button leadingIcon={<Plus className="h-4 w-4" />} onClick={openCreate}>
            Add Site
          </Button>
        }
      />

      <Card title="Visible Sites" eyebrow="Ownership and workspace scope">
        {sites.length ? (
          <div className="overflow-x-auto">
            <table className="min-w-full border-separate border-spacing-0">
              <thead>
                <tr className="text-left text-xs uppercase tracking-[0.18em] text-text-muted">
                  <th className="px-4 py-3">Site</th>
                  <th className="px-4 py-3">Address</th>
                  {isAdmin ? <th className="px-4 py-3">Owner</th> : null}
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sites.map((site) => {
                  const isCurrent = site.id === selectedSiteId;
                  const owner = ownerById.get(site.user_id);

                  return (
                    <tr key={site.id} className="border-b border-border">
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-primary/20 bg-primary/12 text-primary">
                            <MapPinned className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-medium text-text-primary">{site.name}</p>
                              {isCurrent ? <Badge tone="success">Current</Badge> : null}
                            </div>
                            <p className="mt-1 text-xs text-text-muted">Site #{site.id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-sm text-text-secondary">{site.address}</td>
                      {isAdmin ? (
                        <td className="px-4 py-4 text-sm text-text-secondary">
                          {owner ? `${owner.full_name} (${owner.email})` : `User #${site.user_id}`}
                        </td>
                      ) : null}
                      <td className="px-4 py-4 text-sm text-text-secondary">{formatDate(site.created_at, 'dd MMM yyyy')}</td>
                      <td className="px-4 py-4">
                        <div className="flex items-center justify-end gap-2">
                          {!isCurrent ? (
                            <Button size="sm" variant="secondary" onClick={() => setSelectedSite(site.id)}>
                              Use site
                            </Button>
                          ) : null}
                          <Button size="icon" variant="ghost" onClick={() => openEdit(site)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          {deleteCandidate === site.id ? (
                            <>
                              <Button size="sm" variant="danger" loading={deleteMutation.isPending} onClick={() => deleteMutation.mutate(site.id)}>
                                Confirm
                              </Button>
                              <Button size="sm" variant="ghost" onClick={() => setDeleteCandidate(null)}>
                                Cancel
                              </Button>
                            </>
                          ) : (
                            <Button size="icon" variant="ghost" onClick={() => setDeleteCandidate(site.id)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="No sites yet"
            description="Create the first site to unlock the selector in the top bar and start attaching devices."
            action={
              <Button leadingIcon={<Plus className="h-4 w-4" />} onClick={openCreate}>
                Create first site
              </Button>
            }
          />
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingSite(null);
        }}
        title={editingSite ? 'Edit Site' : 'Create Site'}
        description="Sites define the physical scope used by devices, sensors, alerts, and reports."
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button
              variant="ghost"
              onClick={() => {
                setModalOpen(false);
                setEditingSite(null);
              }}
            >
              Cancel
            </Button>
            <Button
              loading={createMutation.isPending || updateMutation.isPending}
              onClick={form.handleSubmit((values) => {
                if (editingSite) {
                  updateMutation.mutate({ siteId: editingSite.id, values });
                  return;
                }
                createMutation.mutate(values);
              })}
            >
              {editingSite ? 'Save changes' : 'Create site'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Input label="Site name" {...form.register('name')} error={form.formState.errors.name?.message} />
          <Input label="Address" {...form.register('address')} error={form.formState.errors.address?.message} />
          {isAdmin ? (
            <Select
              label="Owner"
              value={form.watch('user_id') ?? ''}
              onChange={(event) => form.setValue('user_id', event.target.value)}
              options={ownerOptions}
              placeholder="Select owner"
              hint="Owners control site-scoped access for non-admin users."
            />
          ) : null}
        </div>
      </Modal>
    </div>
  );
}
