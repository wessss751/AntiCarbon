import { useEffect, useState } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Leaf } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';

import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../hooks/useAuth';
import type { LoginRequest } from '../types';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must contain at least 6 characters'),
});

export function Login() {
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
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-page px-4 py-10">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.03]"
        style={{ background: 'radial-gradient(circle at center, rgba(74,222,128,0.9), transparent 55%)' }}
      />
      <Card className="relative z-10 w-full max-w-md border-border-hover bg-card/95 p-8" padded={false}>
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-primary/30 bg-primary/15 text-primary">
            <Leaf className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-text-primary">AntiCarbon</h1>
            <p className="text-sm text-text-muted">Environmental Intelligence Platform</p>
          </div>
        </div>

        <form className="space-y-5" onSubmit={onSubmit}>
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
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
          />
          <Button className="w-full" type="submit" loading={loginMutation.isPending}>
            Sign in
          </Button>
          <p className="text-center text-xs text-text-muted">Accounts are provisioned by an administrator.</p>
        </form>
      </Card>
    </div>
  );
}
