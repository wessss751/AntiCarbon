import { useMemo, useState } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { createThreshold, deleteThreshold, listThresholds, updateThreshold } from '../api/alerts';
import { GaugeBar } from '../components/charts/GaugeBar';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { Select } from '../components/ui/Select';
import { Skeleton } from '../components/ui/Skeleton';
import { Toggle } from '../components/ui/Toggle';
import { useToast } from '../components/ui/Toast';
import { useSiteContext } from '../hooks/useSiteContext';
import type { AlertThresholdRead, AlertThresholdUpdate, SensorType } from '../types';

const thresholdSchema = z
  .object({
    sensor_type: z.enum(['CO2', 'temperature', 'humidity']),
    min_value: z.coerce.number().nullable(),
    max_value: z.coerce.number().nullable(),
    severity: z.enum(['info', 'warning', 'critical']),
    is_active: z.boolean(),
  })
  .refine((values) => (values.min_value === null || values.max_value === null ? true : values.min_value < values.max_value), {
    message: 'Minimum must be strictly less than maximum',
    path: ['max_value'],
  });

type ThresholdFormValues = z.infer<typeof thresholdSchema>;

function normalizeNumber(value: string): number | null {
  return value === '' ? null : Number(value);
}

export function ThresholdConfig() {
  const { pushToast } = useToast();
  const { selectedSite, selectedSiteId } = useSiteContext();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<number | null>(null);
  const [draft, setDraft] = useState<AlertThresholdUpdate>({});

  const thresholdsQuery = useQuery({
    queryKey: ['thresholds-page', selectedSiteId],
    enabled: Boolean(selectedSiteId),
    queryFn: () => listThresholds({ site_id: selectedSiteId ?? undefined }),
  });

  const form = useForm<ThresholdFormValues>({
    resolver: zodResolver(thresholdSchema),
    defaultValues: {
      sensor_type: 'CO2',
      min_value: 400,
      max_value: 1000,
      severity: 'warning',
      is_active: true,
    },
  });

  const createMutation = useMutation({
    mutationFn: (values: ThresholdFormValues) =>
      createThreshold({
        site_id: selectedSiteId ?? 0,
        sensor_type: values.sensor_type,
        min_value: values.min_value,
        max_value: values.max_value,
        severity: values.severity,
        is_active: values.is_active,
      }),
    onSuccess: () => {
      thresholdsQuery.refetch();
      setSheetOpen(false);
      form.reset();
      pushToast({ title: 'Threshold created', description: 'The monitoring rule is now active for this site.', tone: 'success' });
    },
    onError: () => {
      pushToast({ title: 'Unable to create threshold', description: 'Please review the form values.', tone: 'critical' });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: AlertThresholdUpdate }) => updateThreshold(id, payload),
    onSuccess: () => {
      thresholdsQuery.refetch();
      setEditingId(null);
      setDraft({});
      pushToast({ title: 'Threshold updated', description: 'The alert rule has been saved.', tone: 'success' });
    },
    onError: () => {
      pushToast({ title: 'Unable to update threshold', description: 'Please retry the change.', tone: 'critical' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (thresholdId: number) => deleteThreshold(thresholdId),
    onSuccess: () => {
      thresholdsQuery.refetch();
      setDeleteCandidate(null);
      pushToast({ title: 'Threshold removed', description: 'The rule will no longer generate alerts.', tone: 'success' });
    },
    onError: () => {
      pushToast({ title: 'Unable to delete threshold', description: 'Please retry the deletion.', tone: 'critical' });
    },
  });

  const previewValues = form.watch();
  const previewMax = Math.max(previewValues.max_value ?? 1000, (previewValues.min_value ?? 0) + 200);
  const previewValue = ((previewValues.min_value ?? 0) + (previewValues.max_value ?? previewMax)) / 2;

  const thresholds = thresholdsQuery.data ?? [];

  const startEditing = (threshold: AlertThresholdRead) => {
    setEditingId(threshold.id);
    setDraft({
      sensor_type: threshold.sensor_type,
      min_value: threshold.min_value,
      max_value: threshold.max_value,
      severity: threshold.severity,
      is_active: threshold.is_active,
    });
  };

  const updateDraft = <K extends keyof AlertThresholdUpdate>(key: K, value: AlertThresholdUpdate[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };

  const saveDraft = () => {
    if (!editingId) {
      return;
    }

    updateMutation.mutate({ id: editingId, payload: draft });
  };

  if (thresholdsQuery.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-[420px] w-full" />
      </div>
    );
  }

  if (!selectedSiteId || !selectedSite) {
    return <EmptyState title="No site selected" description="Choose a site before configuring sensor thresholds." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Alert Thresholds"
        description={`Define which sensor values should create alerts for ${selectedSite.name}.`}
        action={
          <Button leadingIcon={<Plus className="h-4 w-4" />} onClick={() => setSheetOpen(true)}>
            Add Threshold
          </Button>
        }
      />

      <Card>
        {thresholds.length ? (
          <div className="overflow-x-auto">
            <table className="min-w-full border-separate border-spacing-0">
              <thead>
                <tr className="text-left text-xs uppercase tracking-[0.18em] text-text-muted">
                  <th className="px-4 py-3">Sensor Type</th>
                  <th className="px-4 py-3">Min Value</th>
                  <th className="px-4 py-3">Max Value</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">Active</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {thresholds.map((threshold) => {
                  const isEditing = editingId === threshold.id;
                  return (
                    <tr key={threshold.id} className="border-b border-border">
                      <td className="px-4 py-4">
                        {isEditing ? (
                          <select
                            value={(draft.sensor_type ?? threshold.sensor_type) as SensorType}
                            onChange={(event) => updateDraft('sensor_type', event.target.value as SensorType)}
                            className="h-10 rounded-xl border border-border bg-page px-3 text-sm text-text-primary outline-none"
                          >
                            <option value="CO2">CO2</option>
                            <option value="temperature">Temperature</option>
                            <option value="humidity">Humidity</option>
                          </select>
                        ) : (
                          <span className="text-sm text-text-primary">{threshold.sensor_type}</span>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        {isEditing ? (
                          <input
                            type="number"
                            value={draft.min_value ?? threshold.min_value ?? ''}
                            onChange={(event) => updateDraft('min_value', normalizeNumber(event.target.value))}
                            className="h-10 rounded-xl border border-border bg-page px-3 text-sm text-text-primary outline-none"
                          />
                        ) : (
                          <span className="font-data text-sm text-text-primary">{threshold.min_value ?? '--'}</span>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        {isEditing ? (
                          <input
                            type="number"
                            value={draft.max_value ?? threshold.max_value ?? ''}
                            onChange={(event) => updateDraft('max_value', normalizeNumber(event.target.value))}
                            className="h-10 rounded-xl border border-border bg-page px-3 text-sm text-text-primary outline-none"
                          />
                        ) : (
                          <span className="font-data text-sm text-text-primary">{threshold.max_value ?? '--'}</span>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        {isEditing ? (
                          <select
                            value={draft.severity ?? threshold.severity}
                            onChange={(event) => updateDraft('severity', event.target.value as AlertThresholdUpdate['severity'])}
                            className="h-10 rounded-xl border border-border bg-page px-3 text-sm text-text-primary outline-none"
                          >
                            <option value="info">Info</option>
                            <option value="warning">Warning</option>
                            <option value="critical">Critical</option>
                          </select>
                        ) : (
                          <span className="text-sm text-text-secondary">{threshold.severity}</span>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <Toggle
                          checked={isEditing ? (draft.is_active ?? threshold.is_active) : threshold.is_active}
                          onCheckedChange={(checked) =>
                            isEditing
                              ? updateDraft('is_active', checked)
                              : updateMutation.mutate({ id: threshold.id, payload: { is_active: checked } })
                          }
                        />
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center justify-end gap-2">
                          {isEditing ? (
                            <>
                              <Button size="sm" variant="secondary" loading={updateMutation.isPending} onClick={saveDraft}>
                                Save
                              </Button>
                              <Button size="sm" variant="ghost" onClick={() => { setEditingId(null); setDraft({}); }}>
                                Cancel
                              </Button>
                            </>
                          ) : (
                            <Button size="icon" variant="ghost" onClick={() => startEditing(threshold)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                          )}
                          {deleteCandidate === threshold.id ? (
                            <>
                              <Button size="sm" variant="danger" loading={deleteMutation.isPending} onClick={() => deleteMutation.mutate(threshold.id)}>
                                Confirm
                              </Button>
                              <Button size="sm" variant="ghost" onClick={() => setDeleteCandidate(null)}>
                                Cancel
                              </Button>
                            </>
                          ) : (
                            <Button size="icon" variant="ghost" onClick={() => setDeleteCandidate(threshold.id)}>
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
          <EmptyState title="No thresholds configured" description="Add the first threshold to start generating operational alerts." />
        )}
      </Card>

      <Modal
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Create Threshold"
        description="New thresholds apply immediately to measurements received for this site."
        position="right"
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button variant="ghost" onClick={() => setSheetOpen(false)}>
              Cancel
            </Button>
            <Button loading={createMutation.isPending} onClick={form.handleSubmit((values) => createMutation.mutate(values))}>
              Save Threshold
            </Button>
          </div>
        }
      >
        <div className="space-y-5">
          <Select
            label="Sensor type"
            value={previewValues.sensor_type}
            onChange={(event) => form.setValue('sensor_type', event.target.value as ThresholdFormValues['sensor_type'])}
            options={[
              { label: 'CO2', value: 'CO2' },
              { label: 'Temperature', value: 'temperature' },
              { label: 'Humidity', value: 'humidity' },
            ]}
          />
          <div className="grid gap-4 md:grid-cols-2">
            <Input type="number" label="Minimum value" {...form.register('min_value')} error={form.formState.errors.min_value?.message} />
            <Input type="number" label="Maximum value" {...form.register('max_value')} error={form.formState.errors.max_value?.message} />
          </div>
          <Select
            label="Severity"
            value={previewValues.severity}
            onChange={(event) => form.setValue('severity', event.target.value as ThresholdFormValues['severity'])}
            options={[
              { label: 'Info', value: 'info' },
              { label: 'Warning', value: 'warning' },
              { label: 'Critical', value: 'critical' },
            ]}
          />
          <Toggle checked={previewValues.is_active} onCheckedChange={(checked) => form.setValue('is_active', checked)} label="Threshold active" />
          <div className="rounded-2xl border border-border bg-page/60 p-4">
            <p className="label-muted">Live gauge preview</p>
            <div className="mt-4">
              <GaugeBar
                value={previewValue}
                min={0}
                max={previewMax}
                safeMin={previewValues.min_value}
                safeMax={previewValues.max_value}
              />
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
