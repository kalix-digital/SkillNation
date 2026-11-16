import Link from 'next/link';
import type { Metadata } from 'next';
import { FormShell } from '@/components/auth/form-shell';
import { RegisterForm } from '@/components/auth/register-form';

export const metadata: Metadata = { title: 'Create your account' };

export default function RegisterPage() {
  return (
    <FormShell
      title="Create your account"
      subtitle="Learn practical skills, or teach what you know."
      footer={
        <span>
          Already have an account? <Link className="text-ember-from" href="/login">Sign in</Link>
        </span>
      }
    >
      <RegisterForm />
    </FormShell>
  );
}
