import { KeyRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ChangePasswordCard } from './ChangePasswordCard';

/**
 * Shown over every screen after an admin set a temporary password for this account:
 * the user has to choose their own password before continuing.
 */
export function MustChangePassword() {
  const { profile, signOut } = useAuth();
  if (!profile?.must_change_password) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 sm:items-center sm:p-4">
      <div role="dialog" aria-modal="true" aria-label="Choose a new password" className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:max-w-md sm:rounded-3xl">
        <div className="mb-4 flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50"><KeyRound className="h-5 w-5 text-brand-600" /></span>
          <div>
            <h2 className="text-lg font-bold text-ink">Choose a new password</h2>
            <p className="text-sm text-ink-muted">You signed in with a temporary password from VV Foods. Set your own password to continue.</p>
          </div>
        </div>
        <ChangePasswordCard bare currentLabel="Temporary password" />
        <button className="mt-4 w-full text-center text-sm font-semibold text-ink-muted hover:text-ink" onClick={() => void signOut()}>Sign out</button>
      </div>
    </div>
  );
}
