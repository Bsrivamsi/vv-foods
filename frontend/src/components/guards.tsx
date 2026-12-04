import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { homeForRole, useAuth } from '../context/AuthContext';
import type { UserRole } from '../types/db';
import { Button, PageLoader } from './ui';

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, profile, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname + loc.search }} />;
  if (profile && !profile.is_active) return <Blocked message="Your account has been disabled. Please contact VV Foods." />;
  return <>{children}</>;
}

export function RequireRole({ role, children }: { role: UserRole; children: ReactNode }) {
  const { user, profile, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (!profile) return <PageLoader label="Loading your account…" />;
  if (!profile.is_active) return <Blocked message="Your account has been disabled. Please contact the restaurant owner." />;
  if (profile.role !== role) {
    return <Blocked message={`This area is for ${role === 'admin' ? 'restaurant staff' : 'delivery partners'} only.`} home={homeForRole(profile.role)} />;
  }
  return <>{children}</>;
}

function Blocked({ message, home = '/' }: { message: string; home?: string }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-6 text-center">
      <ShieldAlert className="h-12 w-12 text-brand-400" />
      <p className="max-w-sm text-gray-700">{message}</p>
      <Link to={home}><Button variant="outline">Go to my home</Button></Link>
    </div>
  );
}
