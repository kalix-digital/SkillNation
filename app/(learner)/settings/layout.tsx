import { HubTabs, SETTINGS_TABS } from '@/components/learner/hub-tabs';

export const dynamic = 'force-dynamic';

/**
 * Settings hub (SN-IAR-001): one place for general account, profile, preferences and security,
 * with tabs that link the four sections together (Netflix account tabs pattern).
 */
export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
      <header>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Settings</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Manage your account, profile, preferences and sign-in security.
        </p>
      </header>
      <div className="mt-6">
        <HubTabs label="Settings sections" tabs={SETTINGS_TABS} />
      </div>
      {children}
    </div>
  );
}
