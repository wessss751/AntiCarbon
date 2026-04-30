import { useEffect, useState } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { PageHeader } from '../components/layout/PageHeader';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Input } from '../components/ui/Input';
import { Toggle } from '../components/ui/Toggle';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../hooks/useAuth';
import { ROLE_LABELS } from '../utils/constants';
import { formatDate } from '../utils/formatters';

const passwordSchema = z
  .object({
    current_password: z.string().min(1, 'Enter your current password'),
    new_password: z.string().min(8, 'Use at least 8 characters'),
    confirm_password: z.string().min(8, 'Confirm the new password'),
  })
  .refine((values) => values.new_password === values.confirm_password, {
    message: 'Passwords do not match',
    path: ['confirm_password'],
  });

type PasswordFormValues = z.infer<typeof passwordSchema>;

interface NotificationPreferences {
  email: boolean;
  push: boolean;
}

export function Profile() {
  const { pushToast } = useToast();
  const { user } = useAuth();
  const [preferences, setPreferences] = useState<NotificationPreferences>({ email: true, push: false });

  const form = useForm<PasswordFormValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      current_password: '',
      new_password: '',
      confirm_password: '',
    },
  });

  useEffect(() => {
    const stored = window.localStorage.getItem('anticarbon-notification-prefs');
    if (!stored) {
      return;
    }

    try {
      setPreferences(JSON.parse(stored) as NotificationPreferences);
    } catch {
      // Ignore corrupt local preference payloads.
    }
  }, []);

  const updatePreference = (key: keyof NotificationPreferences, value: boolean) => {
    const next = { ...preferences, [key]: value };
    setPreferences(next);
    window.localStorage.setItem('anticarbon-notification-prefs', JSON.stringify(next));
    pushToast({ title: 'Preference updated', description: 'Local notification preferences were saved in this browser.', tone: 'info' });
  };

  if (!user) {
    return <EmptyState title="Profile unavailable" description="Sign in to inspect your workspace profile." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Profile" description="Review your account metadata and prepare the next security or notification changes." />

      <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
        <Card title="Personal Information" eyebrow="Account">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="label-muted">Full name</p>
              <p className="mt-2 text-sm text-text-primary">{user.full_name ?? '--'}</p>
            </div>
            <div>
              <p className="label-muted">Email</p>
              <p className="mt-2 text-sm text-text-primary">{user.email ?? '--'}</p>
            </div>
            <div>
              <p className="label-muted">Role</p>
              <div className="mt-2">
                <Badge tone="info">{user.role ? ROLE_LABELS[user.role] : 'Role pending'}</Badge>
              </div>
            </div>
            <div>
              <p className="label-muted">Created</p>
              <p className="mt-2 text-sm text-text-primary">{user.created_at ? formatDate(user.created_at, 'dd MMM yyyy') : '--'}</p>
            </div>
          </div>
        </Card>

        <Card title="Change Password" eyebrow="Security">
          <form
            className="space-y-4"
            onSubmit={form.handleSubmit(() => {
              pushToast({
                title: 'Backend support required',
                description: 'The current API does not expose a password change endpoint yet.',
                tone: 'warning',
              });
            })}
          >
            <Input label="Current password" type="password" {...form.register('current_password')} error={form.formState.errors.current_password?.message} />
            <Input label="New password" type="password" {...form.register('new_password')} error={form.formState.errors.new_password?.message} />
            <Input label="Confirm new password" type="password" {...form.register('confirm_password')} error={form.formState.errors.confirm_password?.message} />
            <Button type="submit" variant="secondary">
              Update password
            </Button>
          </form>
        </Card>
      </div>

      <Card title="Notification Preferences" eyebrow="UI only for now">
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-2xl border border-border bg-page/60 px-4 py-4">
            <div>
              <p className="text-sm font-medium text-text-primary">Email digests</p>
              <p className="mt-1 text-sm text-text-secondary">Receive browser-saved preference for daily environmental summaries.</p>
            </div>
            <Toggle checked={preferences.email} onCheckedChange={(checked) => updatePreference('email', checked)} />
          </div>
          <div className="flex items-center justify-between rounded-2xl border border-border bg-page/60 px-4 py-4">
            <div>
              <p className="text-sm font-medium text-text-primary">Push alerts</p>
              <p className="mt-1 text-sm text-text-secondary">Prepare for future push notification support once the backend exposes channels.</p>
            </div>
            <Toggle checked={preferences.push} onCheckedChange={(checked) => updatePreference('push', checked)} />
          </div>
        </div>
      </Card>
    </div>
  );
}
