import { useMemo } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { downloadReport, generateReport, listReports } from '../api/reports';
import { PageHeader } from '../components/layout/PageHeader';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Select } from '../components/ui/Select';
import { Skeleton } from '../components/ui/Skeleton';
import { useToast } from '../components/ui/Toast';
import { useSiteContext } from '../hooks/useSiteContext';
import { REPORT_TYPE_LABELS, REPORT_TYPE_OPTIONS } from '../utils/constants';
import { formatDate, formatShortDate } from '../utils/formatters';

const reportSchema = z.object({
  site_id: z.coerce.number().min(1, 'Select a site'),
  report_type: z.enum(REPORT_TYPE_OPTIONS),
  period_start: z.string().min(1, 'Choose a start date'),
  period_end: z.string().min(1, 'Choose an end date'),
});

type ReportFormValues = z.infer<typeof reportSchema>;

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function Reports() {
  const { pushToast } = useToast();
  const { selectedSiteId, sites } = useSiteContext();

  const form = useForm<ReportFormValues>({
    resolver: zodResolver(reportSchema),
    defaultValues: {
      site_id: selectedSiteId ?? undefined,
      report_type: 'pdf',
      period_start: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      period_end: new Date().toISOString().slice(0, 10),
    },
  });

  const watchSiteId = form.watch('site_id');

  const reportsQuery = useQuery({
    queryKey: ['reports-page', watchSiteId],
    queryFn: () => listReports({ site_id: watchSiteId || undefined }),
  });

  const generateMutation = useMutation({
    mutationFn: (values: ReportFormValues) => generateReport(values),
    onSuccess: () => {
      reportsQuery.refetch();
      pushToast({ title: 'Report generated', description: 'The file is now available for download.', tone: 'success' });
    },
    onError: () => {
      pushToast({ title: 'Unable to generate report', description: 'Please review the selected dates and retry.', tone: 'critical' });
    },
  });

  const downloadMutation = useMutation({
    mutationFn: (reportId: number) => downloadReport(reportId),
    onSuccess: ({ blob, filename }) => {
      downloadBlob(blob, filename);
      pushToast({ title: 'Download started', description: filename, tone: 'success' });
    },
    onError: () => {
      pushToast({ title: 'Unable to download report', description: 'The backend did not return a file.', tone: 'critical' });
    },
  });

  const reportRows = useMemo(() => reportsQuery.data ?? [], [reportsQuery.data]);

  return (
    <div className="space-y-6">
      <PageHeader title="Reports" description="Generate CSV or PDF exports from the measurements stored by the backend." />

      <div className="grid gap-4 xl:grid-cols-[0.8fr_1.2fr]">
        <Card title="Generate Report" eyebrow="On demand">
          <form className="space-y-4" onSubmit={form.handleSubmit((values) => generateMutation.mutate(values))}>
            <Select
              label="Site"
              value={form.watch('site_id') ?? ''}
              onChange={(event) => form.setValue('site_id', Number(event.target.value))}
              options={sites.map((site) => ({ label: site.name, value: site.id }))}
              placeholder="Select site"
            />
            <Select
              label="Format"
              value={form.watch('report_type')}
              onChange={(event) => form.setValue('report_type', event.target.value as ReportFormValues['report_type'])}
              options={REPORT_TYPE_OPTIONS.map((option) => ({ label: REPORT_TYPE_LABELS[option], value: option }))}
              hint="The current backend maps report_type directly to CSV or PDF output."
            />
            <div className="grid gap-4 md:grid-cols-2">
              <label className="block space-y-2">
                <span className="text-sm font-medium text-text-primary">Period start</span>
                <input
                  type="date"
                  value={form.watch('period_start')}
                  onChange={(event) => form.setValue('period_start', event.target.value)}
                  className="h-11 w-full rounded-xl border border-border bg-page px-3 text-sm text-text-primary outline-none"
                />
              </label>
              <label className="block space-y-2">
                <span className="text-sm font-medium text-text-primary">Period end</span>
                <input
                  type="date"
                  value={form.watch('period_end')}
                  onChange={(event) => form.setValue('period_end', event.target.value)}
                  className="h-11 w-full rounded-xl border border-border bg-page px-3 text-sm text-text-primary outline-none"
                />
              </label>
            </div>
            <Button className="w-full" type="submit" loading={generateMutation.isPending}>
              {generateMutation.isPending ? 'Generating report...' : 'Generate report'}
            </Button>
          </form>
        </Card>

        <Card title="Report History" eyebrow="Available files">
          {reportsQuery.isLoading ? (
            <Skeleton className="h-72 w-full" />
          ) : reportRows.length ? (
            <div className="overflow-x-auto">
              <table className="min-w-full border-separate border-spacing-0">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-[0.18em] text-text-muted">
                    <th className="px-4 py-3">Format</th>
                    <th className="px-4 py-3">Site</th>
                    <th className="px-4 py-3">Period</th>
                    <th className="px-4 py-3">Created</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Download</th>
                  </tr>
                </thead>
                <tbody>
                  {reportRows.map((report) => {
                    const siteName = sites.find((site) => site.id === report.site_id)?.name ?? `Site #${report.site_id}`;
                    const statusTone = report.file_path ? 'success' : 'warning';
                    return (
                      <tr key={report.id} className="border-b border-border">
                        <td className="px-4 py-4 text-sm text-text-primary">{report.report_type === 'csv' || report.report_type === 'pdf' ? REPORT_TYPE_LABELS[report.report_type] : report.report_type.toUpperCase()}</td>
                        <td className="px-4 py-4 text-sm text-text-secondary">{siteName}</td>
                        <td className="px-4 py-4 text-sm text-text-secondary">
                          {formatShortDate(report.period_start)} to {formatShortDate(report.period_end)}
                        </td>
                        <td className="px-4 py-4 text-sm text-text-secondary">{formatDate(report.created_at, 'dd MMM yyyy, HH:mm')}</td>
                        <td className="px-4 py-4"><Badge tone={statusTone}>{report.file_path ? 'Ready' : 'Generating'}</Badge></td>
                        <td className="px-4 py-4 text-right">
                          <Button size="sm" variant="secondary" loading={downloadMutation.isPending} onClick={() => downloadMutation.mutate(report.id)}>
                            Download
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="No reports yet" description="Generate your first report from the panel on the left." />
          )}
        </Card>
      </div>
    </div>
  );
}

