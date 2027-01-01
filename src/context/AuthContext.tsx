import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { User } from '../types';
import { apiRequest } from '../lib/api';
import { signOut as baSignOut, useSession } from '../lib/auth-client';

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  isAdmin: boolean;
  login: (identity: string, password: string) => Promise<User>;
  register: (payload: { fullName: string; email: string; phone?: string; password: string }) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<User | null>;
  updateProfile: (payload: { fullName: string; phone?: string; image?: string | null }) => Promise<User>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const checkIsAdmin = (role?: string | null): boolean => {
  const r = String(role || '').trim().toLowerCase();
  return ['admin', 'administrator', 'super admin', 'super-admin', 'superadmin', 'manager'].includes(r);
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const userUpdateVersion = useRef(0);
  const { data: baSession, isPending: baPending } = useSession();

  const refreshUser = useCallback(async (): Promise<User | null> => {
    try {
      const res = await apiRequest<{ ok: boolean; user: User | null }>('/api/account/me');
      setUser(res.user || null);
      return res.user || null;
    } catch {
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    const requestVersion = userUpdateVersion.current;
    (async () => {
      try {
        const res = await apiRequest<{ ok: boolean; user: User | null }>('/api/account/me');
        if (active && requestVersion === userUpdateVersion.current) setUser(res.user || null);
      } catch {
        if (active && requestVersion === userUpdateVersion.current) setUser(null);
      } finally {
        if (active && !baPending) setIsLoading(false);
      }
    })();
    return () => { active = false; };
  }, [baPending, baSession?.user?.id]);

  const login = async (identity: string, password: string): Promise<User> => {
    const res = await apiRequest<{ ok: boolean; user: User }>('/api/account/login', {
      method: 'POST',
      body: JSON.stringify({ identity, password }),
    });
    userUpdateVersion.current += 1;
    setUser(res.user);
    if (typeof document !== 'undefined') {
      document.cookie = `ims_current_user=${encodeURIComponent(JSON.stringify(res.user))}; path=/; max-age=${60 * 60 * 24 * 7}; SameSite=Lax`;
    }
    return res.user;
  };

  const register = async (payload: { fullName: string; email: string; phone?: string; password: string }): Promise<User> => {
    const res = await apiRequest<{ ok: boolean; user: User }>('/api/account/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setUser(res.user);
    return res.user;
  };

  const logout = async () => {
    try {
      await apiRequest('/api/account/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    try {
      await baSignOut();
    } catch {
      // ignore
    }
    if (typeof document !== 'undefined') {
      document.cookie = 'ims_current_user=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
    }
    setUser(null);
  };

  const updateProfile = async (payload: { fullName: string; phone?: string; image?: string | null }): Promise<User> => {
    const res = await apiRequest<{ ok: boolean; user: User }>('/api/account/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    setUser(res.user);
    return res.user;
  };

  const changePassword = async (currentPassword: string, newPassword: string): Promise<void> => {
    await apiRequest('/api/account/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAdmin: checkIsAdmin(user?.role),
        login,
        register,
        logout,
        refreshUser,
        updateProfile,
        changePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
