import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export function Navbar() {
  const { user, signOut } = useAuth();
  const nav = useNavigate();
  const { pathname } = useLocation();

  const handleLogout = async () => {
    await signOut();
    nav('/login', { replace: true });
  };

  const navLink = (to: string, label: string) => (
    <button
      onClick={() => nav(to)}
      className={`text-sm font-medium px-3 py-1.5 rounded transition-colors ${
        pathname === to || pathname.startsWith(to + '/')
          ? 'text-orange-600 bg-orange-50'
          : 'text-gray-600 hover:text-gray-900'
      }`}
    >
      {label}
    </button>
  );

  return (
    <nav className="bg-white border-b border-gray-200 px-4 py-3">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-6">
          <span
            className="text-base font-semibold text-gray-900 cursor-pointer"
            onClick={() => nav('/missions/new')}
          >
            AWS Mission Architect
          </span>
          <div className="flex gap-1">
            {navLink('/missions/new', 'New Mission')}
            {navLink('/missions', 'History')}
            {navLink('/profile', 'Profile')}
          </div>
        </div>
        <div className="flex items-center gap-3">
          {user && (
            <span className="text-xs text-gray-400 hidden sm:block">
              {user.signInDetails?.loginId ?? user.username}
            </span>
          )}
          <button
            onClick={handleLogout}
            className="text-sm text-gray-600 hover:text-red-600 border border-gray-200 hover:border-red-300 px-3 py-1.5 rounded transition-colors"
          >
            Logout
          </button>
        </div>
      </div>
    </nav>
  );
}
