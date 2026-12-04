import { useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { ChangePasswordCard } from '../../components/ChangePasswordCard';
import { Card } from '../../components/ui';

export default function DeliveryAccount() {
  const { profile } = useAuth();
  useEffect(() => { document.title = 'Account · VV Delivery'; }, []);
  return (
    <div className="space-y-4">
      <h1 className="text-lg font-extrabold">Account</h1>
      <Card className="p-4 text-sm">
        <p className="font-bold">{profile?.full_name}</p>
        <p className="text-gray-600">{profile?.email}</p>
        <p className="text-gray-600">{profile?.phone}</p>
        <p className="mt-2 text-xs text-gray-500">Forgot your password? Use “Forgot password?” on the sign-in page, or ask the restaurant to set a temporary one.</p>
      </Card>
      <ChangePasswordCard />
    </div>
  );
}
