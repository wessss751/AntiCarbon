import { useState } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { createUser, deleteUser, listUsers, updateUser } from '../api/users';
import { PageHeader } from '../components/layout/PageHeader';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { Select } from '../components/ui/Select';
import { Skeleton } from '../components/ui/Skeleton';
import { Toggle } from '../components/ui/Toggle';
import { useToast } from '../components/ui/Toast';
import type { UserRead } from '../types';
import { ROLE_LABELS } from '../utils/constants';
import { formatDate, getInitials } from '../utils/formatters';

const inviteSchema = z.object({
  full_name: z.string().min(2, 'Full name is required'),
  email: z.string().email('Enter a valid email'),
  role: z.enum(['admin', 'env_manager', 'technician', 'site_manager', 'analyst']),
  password: z.string().min(8, 'Temporary password must contain at least 8 characters'),
});

const editSchema = z.object({
  full_name: z.string().min(2, 'Full name is required'),
  email: z.string().email('Enter a valid email'),
  role: z.enum(['admin', 'env_manager', 'technician', 'site_manager', 'analyst']),
  is_active: z.boolean(),
  password: z.string().refine((value) => !value || value.length >= 8, 'Use at least 8 characters').optional(),
});

type InviteFormValues = z.infer<typeof inviteSchema>;
type EditFormValues = z.infer<typeof editSchema>;

export function UserManagement() {
  const { pushToast } = useToast();
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserRead | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<number | null>(null);

  const usersQuery = useQuery({
    queryKey: ['users-page'],
    queryFn: listUsers,
    retry: false,
  });

  const inviteForm = useForm<InviteFormValues>({
    resolver: zodResolver(inviteSchema),
    defaultValues: {
      full_name: '',
      email: '',
      role: 'technician',
      password: '',
    },
  });

  const editForm = useForm<EditFormValues>({
    resolver: zodResolver(editSchema),
    defaultValues: {
      full_name: '',
      email: '',
      role: 'technician',
      is_active: true,
      password: '',
    },
  });

  const createMutation = useMutation({
    mutationFn: (values: InviteFormValues) => createUser({ ...values, is_active: true }),
    onSuccess: () => {
      usersQuery.refetch();
      setInviteModalOpen(false);
      inviteForm.reset();
      pushToast({ title: 'User created', description: 'The new account is now available in the team directory.', tone: 'success' });
    },
    onError: () => {
      pushToast({ title: 'Unable to create user', description: 'Please review the invitation form.', tone: 'critical' });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ userId, payload }: { userId: number; payload: Parameters<typeof updateUser>[1] }) => updateUser(userId, payload),
    onSuccess: () => {
      usersQuery.refetch();
      setEditingUser(null);
      pushToast({ title: 'User updated', description: 'Directory changes were saved.', tone: 'success' });
    },
    onError: () => {
      pushToast({ title: 'Unable to update user', description: 'Please retry the directory change.', tone: 'critical' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (userId: number) => deleteUser(userId),
    onSuccess: () => {
      usersQuery.refetch();
      setDeleteCandidate(null);
      pushToast({ title: 'User removed', description: 'The account has been deleted.', tone: 'success' });
    },
    onError: () => {
      pushToast({ title: 'Unable to remove user', description: 'Please retry the deletion.', tone: 'critical' });
    },
  });

  const openEdit = (user: UserRead) => {
    setEditingUser(user);
    editForm.reset({
      full_name: user.full_name,
      email: user.email,
      role: user.role,
      is_active: user.is_active,
      password: '',
    });
  };

  if (usersQuery.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-[420px] w-full" />
      </div>
    );
  }

  if (usersQuery.isError) {
    return <EmptyState title="Team directory unavailable" description="This view requires an admin session and a healthy users API." tone="error" />;
  }

  const users = usersQuery.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team"
        description="Manage backend users, assign roles, and keep access credentials current."
        meta={<Badge tone="info">{users.length} users</Badge>}
        action={
          <Button leadingIcon={<Plus className="h-4 w-4" />} onClick={() => setInviteModalOpen(true)}>
            Invite User
          </Button>
        }
      />

      <Card>
        {users.length ? (
          <div className="overflow-x-auto">
            <table className="min-w-full border-separate border-spacing-0">
              <thead>
                <tr className="text-left text-xs uppercase tracking-[0.18em] text-text-muted">
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id} className="border-b border-border">
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/15 font-semibold text-primary">
                          {getInitials(user.full_name)}
                        </div>
                        <div>
                          <p className="text-sm font-medium text-text-primary">{user.full_name}</p>
                          <p className="text-xs text-text-muted">User #{user.id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-sm text-text-secondary">{user.email}</td>
                    <td className="px-4 py-4">
                      <Select
                        value={user.role}
                        onChange={(event) => updateMutation.mutate({ userId: user.id, payload: { role: event.target.value as InviteFormValues['role'] } })}
                        options={Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label }))}
                      />
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <span className={`status-dot ${user.is_active ? 'status-dot-live' : 'status-dot-idle'}`} />
                        <Toggle checked={user.is_active} onCheckedChange={(checked) => updateMutation.mutate({ userId: user.id, payload: { is_active: checked } })} />
                      </div>
                    </td>
                    <td className="px-4 py-4 text-sm text-text-secondary">{formatDate(user.created_at, 'dd MMM yyyy')}</td>
                    <td className="px-4 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <Button size="icon" variant="ghost" onClick={() => openEdit(user)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        {deleteCandidate === user.id ? (
                          <>
                            <Button size="sm" variant="danger" loading={deleteMutation.isPending} onClick={() => deleteMutation.mutate(user.id)}>
                              Confirm
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setDeleteCandidate(null)}>
                              Cancel
                            </Button>
                          </>
                        ) : (
                          <Button size="icon" variant="ghost" onClick={() => setDeleteCandidate(user.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No users found" description="Create the first account from the invitation modal." />
        )}
      </Card>

      <Modal
        open={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
        title="Invite User"
        description="The backend creates the account immediately, so this form collects the role and a temporary password up front."
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button variant="ghost" onClick={() => setInviteModalOpen(false)}>
              Cancel
            </Button>
            <Button loading={createMutation.isPending} onClick={inviteForm.handleSubmit((values) => createMutation.mutate(values))}>
              Create account
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Input label="Full name" {...inviteForm.register('full_name')} error={inviteForm.formState.errors.full_name?.message} />
          <Input label="Email" type="email" {...inviteForm.register('email')} error={inviteForm.formState.errors.email?.message} />
          <Select
            label="Role"
            value={inviteForm.watch('role')}
            onChange={(event) => inviteForm.setValue('role', event.target.value as InviteFormValues['role'])}
            options={Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label }))}
          />
          <Input label="Temporary password" type="password" {...inviteForm.register('password')} error={inviteForm.formState.errors.password?.message} />
        </div>
      </Modal>

      <Modal
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title="Edit User"
        description="Update identity fields, role, activation state, or set a fresh password for this account."
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button variant="ghost" onClick={() => setEditingUser(null)}>
              Cancel
            </Button>
            <Button
              loading={updateMutation.isPending}
              onClick={editForm.handleSubmit((values) => {
                if (!editingUser) {
                  return;
                }

                updateMutation.mutate({
                  userId: editingUser.id,
                  payload: {
                    full_name: values.full_name,
                    email: values.email,
                    role: values.role,
                    is_active: values.is_active,
                    ...(values.password?.trim() ? { password: values.password.trim() } : {}),
                  },
                });
              })}
            >
              Save changes
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Input label="Full name" {...editForm.register('full_name')} error={editForm.formState.errors.full_name?.message} />
          <Input label="Email" type="email" {...editForm.register('email')} error={editForm.formState.errors.email?.message} />
          <Select
            label="Role"
            value={editForm.watch('role')}
            onChange={(event) => editForm.setValue('role', event.target.value as EditFormValues['role'])}
            options={Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label }))}
          />
          <Input
            label="New password"
            type="password"
            {...editForm.register('password')}
            hint="Leave blank to keep the current password."
            error={editForm.formState.errors.password?.message}
          />
          <Toggle checked={editForm.watch('is_active')} onCheckedChange={(checked) => editForm.setValue('is_active', checked)} label="Account active" />
        </div>
      </Modal>
    </div>
  );
}
