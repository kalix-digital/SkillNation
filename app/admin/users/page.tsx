import { redirect } from 'next/navigation';
import { changeUserStatus } from '../actions';
import { getPageActor } from '@/lib/auth/page-actor';
import { listUsers } from '@/modules/admin';

export const metadata = { title: 'Users · Admin' };

/** User management (SN-FS-ADM-F10…F12). Role assignment stays super-admin only in the schema. */
export const dynamic = 'force-dynamic';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminUsersPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const search = (Array.isArray(params.search) ? params.search[0] : params.search) ?? '';
  const ok = Array.isArray(params.ok) ? params.ok[0] : params.ok;
  const error = Array.isArray(params.error) ? params.error[0] : params.error;

  const actor = await getPageActor();
  if (!actor) redirect('/login?next=/admin/users');

  const result = await listUsers(actor.id, { search });
  const users = result.ok ? result.users : [];

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Users</h1>

      {ok && <p className="mt-3 text-sm text-ember-from">{ok}</p>}
      {error && (
        <p role="alert" className="mt-3 text-sm text-ink-secondary">
          {error}
        </p>
      )}

      <form className="mt-5 flex flex-col gap-3 sm:flex-row" action="/admin/users" method="get">
        <input
          type="search"
          name="search"
          defaultValue={search}
          placeholder="Email, name or account ID"
          aria-label="Search users"
          className="w-full rounded-full border border-line-strong bg-surface-raised px-4 py-2.5 text-sm"
        />
        <button className="btn-primary !py-2.5 w-full sm:w-auto" type="submit">
          Search
        </button>
      </form>

      <div
        role="region"
        aria-label="Accounts table"
        tabIndex={0}
        className="mt-6 overflow-x-auto rounded-card border border-surface-line"
      >
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Accounts with status, roles and enrolment counts</caption>
          <thead className="bg-surface-raised text-xs uppercase tracking-wide text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3">Account</th>
              <th scope="col" className="px-4 py-3">Status</th>
              <th scope="col" className="px-4 py-3">Roles</th>
              <th scope="col" className="px-4 py-3">Enrolments</th>
              <th scope="col" className="px-4 py-3">Change status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-line">
            {users.map((user) => (
              <tr key={user.id}>
                <td className="px-4 py-3">
                  <p className="font-medium">{user.displayName ?? '—'}</p>
                  <p className="text-xs text-ink-muted">{user.email}</p>
                </td>
                <td className="px-4 py-3 capitalize">{user.status}</td>
                <td className="px-4 py-3 text-xs text-ink-secondary">
                  {user.roles.join(', ') || '—'}
                </td>
                <td className="px-4 py-3">{user.enrolments}</td>
                <td className="px-4 py-3">
                  <form action={changeUserStatus} className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="userId" value={user.id} />
                    <select
                      name="status"
                      defaultValue={user.status}
                      aria-label={`Status for ${user.email}`}
                      className="rounded border border-line-strong bg-surface-raised px-2 py-1 text-xs"
                    >
                      <option value="active">active</option>
                      <option value="suspended">suspended</option>
                      <option value="deactivated">deactivated</option>
                    </select>
                    <input
                      name="reason"
                      required
                      minLength={3}
                      placeholder="Reason"
                      aria-label={`Reason for ${user.email}`}
                      className="w-32 rounded border border-line-strong bg-surface-raised px-2 py-1 text-xs"
                    />
                    <button type="submit" className="btn-ghost !px-3 !py-1 text-xs">
                      Save
                    </button>
                  </form>
                </td>
              </tr>
            ))}
            {users.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-ink-secondary">
                  No accounts match that search.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
