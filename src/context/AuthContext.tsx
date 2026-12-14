import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
  useCallback,
  useMemo,
} from 'react';
import { apiClient, TOKEN_STORAGE_KEY } from '../services/api';
import {
  ACTIVE_TENANT_STORAGE_KEY,
  purgeTenantBrowserCaches,
} from '../lib/offlineSync/idbPersister';
import { UserProfile, UserRole } from '../types';

export interface TenantInfo {
  id: string;
  name: string;
  domain?: string | null;
  industry?: string | null;
  createdAt?: string;
}

export interface AuthContextType {
  user: UserProfile | null;
  tenant: TenantInfo | null;
  loading: boolean;
  token: string | null;
  isTenantAdmin: boolean;
  login: (email: string, pass: string) => Promise<any>;
  register: (payload: {
    email: string;
    password: string;
    displayName: string;
    tenantName: string;
    domain?: string;
    industry?: string;
  }) => Promise<any>;
  logout: () => void;
  signInWithEmail: (email: string, pass: string) => Promise<any>;
  signUpWithEmail: (
    email: string,
    pass: string,
    displayName?: string,
    role?: UserRole
  ) => Promise<any>;
  signInWithGoogle: () => Promise<any>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

function isExternalUnauthenticatedPath(): boolean {
  if (typeof window === 'undefined') return false;
  const p = window.location.pathname;
  return (
    p === '/portal' ||
    p.startsWith('/portal/') ||
    p.startsWith('/book/') ||
    p.startsWith('/forms/') ||
    p.startsWith('/public/forms/')
  );
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [tenant, setTenant] = useState<TenantInfo | null>(null);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [loading, setLoading] = useState<boolean>(true);

  const checkAuth = useCallback(async () => {
    if (isExternalUnauthenticatedPath()) {
      setLoading(false);
      return;
    }

    const storedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!storedToken) {
      setUser(null);
      setTenant(null);
      setLoading(false);
      return;
    }

    try {
      const data = await apiClient.get<{ user: any; tenant: any }>('/auth/me');
      if (data && data.user) {
        if (data.user.tenantId) {
          localStorage.setItem(ACTIVE_TENANT_STORAGE_KEY, data.user.tenantId);
        }
        setUser({
          uid: data.user.id,
          email: data.user.email,
          displayName: data.user.displayName,
          photoURL: data.user.photoURL,
          role: data.user.role,
          createdAt: data.user.createdAt,
          tenantId: data.user.tenantId,
          isTenantAdmin: Boolean(data.user.isTenantAdmin),
          profileId: data.user.profileId,
        });
        setTenant(data.tenant || null);
        setToken(storedToken);
      } else {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        void purgeTenantBrowserCaches();
        setUser(null);
        setTenant(null);
      }
    } catch (err) {
      console.warn('[AuthContext] Session token invalid or expired:', err);
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      void purgeTenantBrowserCaches();
      setUser(null);
      setTenant(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void checkAuth();

    const handleUnauthorized = () => {
      setUser(null);
      setTenant(null);
      setToken(null);
    };

    window.addEventListener('shogun:unauthorized', handleUnauthorized);
    return () => {
      window.removeEventListener('shogun:unauthorized', handleUnauthorized);
    };
  }, [checkAuth]);

  const login = useCallback(async (email: string, pass: string) => {
    setLoading(true);
    try {
      const res = await apiClient.post<{
        token: string;
        user: any;
        tenant: any;
      }>('/auth/login', { email, password: pass });

      if (res.token) {
        const prevTenant = localStorage.getItem(ACTIVE_TENANT_STORAGE_KEY);
        if (prevTenant && prevTenant !== res.user.tenantId) {
          await purgeTenantBrowserCaches();
        }
        localStorage.setItem(TOKEN_STORAGE_KEY, res.token);
        if (res.user?.tenantId) {
          localStorage.setItem(ACTIVE_TENANT_STORAGE_KEY, res.user.tenantId);
        }
        setToken(res.token);
        setUser({
          uid: res.user.id,
          email: res.user.email,
          displayName: res.user.displayName,
          photoURL: res.user.photoURL,
          role: res.user.role,
          createdAt: new Date().toISOString(),
          tenantId: res.user.tenantId,
          isTenantAdmin: Boolean(res.user.isTenantAdmin),
          profileId: res.user.profileId,
        });
        setTenant(res.tenant || null);
      }
      return res;
    } finally {
      setLoading(false);
    }
  }, []);

  const register = useCallback(
    async (payload: {
      email: string;
      password: string;
      displayName: string;
      tenantName: string;
      domain?: string;
      industry?: string;
    }) => {
      setLoading(true);
      try {
        const res = await apiClient.post<{
          token: string;
          user: any;
          tenant: any;
        }>('/auth/register', payload);

        if (res.token) {
          await purgeTenantBrowserCaches();
          localStorage.setItem(TOKEN_STORAGE_KEY, res.token);
          if (res.user?.tenantId) {
            localStorage.setItem(ACTIVE_TENANT_STORAGE_KEY, res.user.tenantId);
          }
          setToken(res.token);
          setUser({
            uid: res.user.id,
            email: res.user.email,
            displayName: res.user.displayName,
            role: res.user.role,
            createdAt: new Date().toISOString(),
            tenantId: res.user.tenantId,
            isTenantAdmin: Boolean(res.user.isTenantAdmin),
            profileId: res.user.profileId,
          });
          setTenant(res.tenant || null);
        }
        return res;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    void purgeTenantBrowserCaches();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('shogun:logout'));
    }
    setUser(null);
    setTenant(null);
    setToken(null);
  }, []);

  const signInWithEmail = useCallback(
    async (email: string, pass: string) => login(email, pass),
    [login]
  );

  const signUpWithEmail = useCallback(
    async (
      email: string,
      pass: string,
      displayName?: string,
      _role: UserRole = 'developer'
    ) =>
      register({
        email,
        password: pass,
        displayName: displayName || email.split('@')[0],
        tenantName: `${displayName || email.split('@')[0]}'s Workspace`,
      }),
    [register]
  );

  const signInWithGoogle = useCallback(async () => {
    throw new Error('Google OAuth is not configured for this environment.');
  }, []);

  const signOut = useCallback(async () => {
    logout();
  }, [logout]);

  const isTenantAdmin = Boolean(user?.isTenantAdmin || user?.role === 'admin');

  const value = useMemo<AuthContextType>(
    () => ({
      user,
      tenant,
      loading,
      token,
      isTenantAdmin,
      login,
      register,
      logout,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      signOut,
    }),
    [
      user,
      tenant,
      loading,
      token,
      isTenantAdmin,
      login,
      register,
      logout,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      signOut,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default AuthContext;
