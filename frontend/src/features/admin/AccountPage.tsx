import { useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { ChangePasswordCard } from '../../components/ChangePasswordCard';
import { Card } from '../../components/ui';
import { PageHeader } from './PageHeader';

export default function AccountPage() {
  const { profile } = useAuth();
  useEffect(() => { document.title = 'My account · VV Admin'; }, []);
  return (
    <div className="max-w-lg space-y-5">
      <PageHeader title="My account" />
      <Card className="p-5 text-sm">
        <p className="font-bold">{profile?.full_name}</p>
        <p className="text-gray-600">{profile?.email}{profile?.phone && ` · ${profile.phone}`}</p>
        <p className="mt-2 text-xs text-gray-500">Forgot your password? Use “Forgot password?” on the sign-in page to get a reset code by email.</p>
      </Card>
      <ChangePasswordCard />
    </div>
  );
}
