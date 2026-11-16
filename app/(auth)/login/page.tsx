import Link from 'next/link';
import type { Metadata } from 'next';
import { FormShell } from '@/components/auth/form-shell';
import { LoginForm } from '@/components/auth/login-form';

export const metadata: Metadata = { title: 'Sign in' };

export default function LoginPage() {
  return (
    <FormShell
      title="Sign in"
      footer={
        <div className="flex flex-col gap-1">
          <Link className="text-ember-from" href="/forgot-password">Forgot your password?</Link>
          <span>
            New here? <Link className="text-ember-from" href="/register">Create an account</Link>
          </span>
        </div>
      }
    >
      <LoginForm />
    </FormShell>
  );
}
