import { useEffect, useState } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { Activity, Eye, EyeOff, Radar, ShieldCheck, Waves } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';

import { BrandLogo } from '../components/brand/BrandLogo';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../hooks/useAuth';
import { useI18n } from '../i18n/I18nProvider';
import type { LoginRequest } from '../types';

export function Login() {
  const { t } = useI18n();
  const loginSchema = z.object({
    email: z.string().email('Enter a valid email address'),
    password: z.string().min(6, 'Password must contain at least 6 characters'),
  });

  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { pushToast } = useToast();
  const { isAuthenticated, loginMutation } = useAuth();

  const {
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<LoginRequest>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }

    const nextPath = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? '/dashboard';
    navigate(nextPath, { replace: true });
  }, [isAuthenticated, location.state, navigate]);

  const onSubmit = handleSubmit(async (values) => {
    try {
      await loginMutation.mutateAsync(values);
      pushToast({
        title: 'Session started',
        description: 'Your monitoring workspace is ready.',
        tone: 'success',
      });
      navigate('/dashboard', { replace: true });
    } catch (error) {
      const description = error instanceof Error ? error.message : 'Unable to sign you in.';
      pushToast({
        title: 'Authentication failed',
        description,
        tone: 'critical',
      });
    }
  });

  return (
    <div className="relative min-h-screen overflow-hidden bg-page px-4 py-8">
      <div className="pointer-events-none absolute inset-0 surface-grid opacity-35" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-[radial-gradient(circle_at_top_right,rgba(0,209,255,0.16),transparent_50%)]" />

      <div className="relative mx-auto grid min-h-[calc(100vh-64px)] max-w-7xl gap-8 xl:grid-cols-[1.1fr_0.9fr] xl:items-center">
        <section className="space-y-8">
          <div className="space-y-4">
            <div className="inline-flex max-w-full rounded-md border border-border bg-[#071019] px-3 py-2 shadow-[inset_0_0_0_1px_rgba(0,209,255,0.08)]">
              <BrandLogo variant="horizontal" className="h-5 w-auto md:h-6" alt="AntiCarbon" />
            </div>
            <div className="inline-flex items-center gap-3 rounded-md border border-primary/30 bg-primary/10 px-4 py-2 text-sm text-primary">
              <Activity className="h-4 w-4" />
              <span className="font-medium uppercase tracking-[0.2em]">{t('Mission telemetry')}</span>
            </div>
            <div>
              <p className="label-muted">{t('Control Surface')}</p>
              <h1 className="mt-4 max-w-3xl text-4xl font-semibold tracking-tight text-text-primary md:text-6xl">
                {t('Mission control for emissions')}
              </h1>
              <p className="mt-4 max-w-2xl text-base text-text-secondary md:text-lg">
                {t('Live device streams, threshold state, and forecast readiness stay visible at all times.')}
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {[
              { icon: Activity, title: 'Real-time emissions telemetry' },
              { icon: Waves, title: 'Predictive carbon control' },
              { icon: ShieldCheck, title: 'Alert routing and audit trails' },
            ].map((item) => (
              <Card key={item.title} className="surface-panel rounded-md">
                <item.icon className="h-5 w-5 text-primary" />
                <p className="mt-5 text-sm font-semibold text-text-primary">{t(item.title)}</p>
              </Card>
            ))}
          </div>
        </section>

        <Card className="surface-panel relative z-10 w-full max-w-xl justify-self-end p-0" padded={false}>
          <div className="border-b border-border px-8 py-7">
            <div className="flex items-center gap-3">
              <BrandLogo variant="icon" className="h-8 w-8 shrink-0" alt="AntiCarbon icon" />
              <div>
                <p className="text-base font-semibold text-text-primary">AntiCarbon</p>
                <p className="mt-1 text-sm text-text-secondary">{t('Environmental Intelligence Platform')}</p>
              </div>
            </div>
          </div>

          <form className="space-y-5 px-8 py-8" onSubmit={onSubmit}>
            <Input label="Email" placeholder="you@company.com" autoComplete="email" {...register('email')} error={errors.email?.message} />
            <Input
              label="Password"
              placeholder="Enter your password"
              autoComplete="current-password"
              type={showPassword ? 'text' : 'password'}
              {...register('password')}
              error={errors.password?.message}
              rightAddon={
                <button
                  type="button"
                  className="text-text-secondary transition-colors hover:text-text-primary"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={showPassword ? t('Hide password') : t('Show password')}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
            />
            <Button className="w-full" type="submit" loading={loginMutation.isPending}>
              Sign in
            </Button>
            <p className="text-center text-xs text-text-muted">{t('Accounts are provisioned by an administrator.')}</p>
          </form>
        </Card>
      </div>
    </div>
  );
}
