import { Authenticator } from '@aws-amplify/ui-react';
import '@aws-amplify/ui-react/styles.css';
import { useNavigate } from 'react-router-dom';
import { useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';

export default function Login() {
  const { user } = useAuth();
  const nav = useNavigate();
  useEffect(() => { if (user) nav('/missions/new'); }, [user, nav]);
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="w-full max-w-md">
        <h1 className="text-2xl font-bold text-center text-gray-900 mb-6">AWS Mission Architect</h1>
        <Authenticator />
      </div>
    </div>
  );
}
