import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import {
  fetchCurrentSession,
  listUserConversations,
  updateUserProfilePreferences,
} from '../services/mongoService';
import {
  AuthUser,
  Conversation,
  CurrencyCode,
  TravelStyle,
  UserPrivateInfo,
  UserProfile,
} from '../types';

const GUEST_STORAGE_KEY = 'tourista_guest_session';
const ADMIN_EMAIL = 'anuteli386@gmail.com';

interface AuthContextValue {
  user: AuthUser | null;
  isGuest: boolean;
  authReady: boolean;
  signingIn: boolean;
  authError: string | null;
  authNotice: string | null;
  passwordRecoveryMode: boolean;
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
  conversations: Conversation[];
  conversationsLoading: boolean;
  signUpWithEmail: (
    email: string,
    pass: string,
    name: string,
  ) => Promise<{ needsEmailConfirmation: boolean }>;
  signInWithEmail: (email: string, pass: string) => Promise<void>;
  sendPasswordResetEmail: (email: string) => Promise<void>;
  completePasswordReset: (newPassword: string) => Promise<void>;
  continueAsGuest: () => void;
  exitGuestToLogin: () => void;
  signOut: () => Promise<void>;
  clearAuthError: () => void;
  clearAuthNotice: () => void;
  clearPasswordRecoveryMode: () => void;
  refreshConversations: () => Promise<void>;
  savePreferences: (prefs: {
    displayName: string;
    preferredCurrency: CurrencyCode;
    travelStyle: TravelStyle;
    homeAirport?: string;
  }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readGuestPreference(): boolean {
  try {
    return window.localStorage.getItem(GUEST_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeGuestPreference(enabled: boolean): void {
  try {
    if (enabled) {
      window.localStorage.setItem(GUEST_STORAGE_KEY, '1');
    } else {
      window.localStorage.removeItem(GUEST_STORAGE_KEY);
    }
  } catch {
    // Ignore localStorage unavailability
  }
}

function mapSupabaseUser(sbUser: SupabaseUser): {
  authUser: AuthUser;
  defaultProfile: UserProfile;
  defaultPrivateInfo: UserPrivateInfo;
} {
  const email = (sbUser.email || '').trim().toLowerCase();
  const metadata = (sbUser.user_metadata || {}) as Record<string, unknown>;
  const rawName =
    (typeof metadata.full_name === 'string' && metadata.full_name.trim()) ||
    (typeof metadata.display_name === 'string' && metadata.display_name.trim()) ||
    (typeof metadata.name === 'string' && metadata.name.trim()) ||
    email.split('@')[0] ||
    'Traveler';
  const role: 'admin' | 'user' =
    email === ADMIN_EMAIL.toLowerCase() ? 'admin' : 'user';

  return {
    authUser: {
      uid: sbUser.id,
      email,
      displayName: rawName,
      role,
    },
    defaultProfile: {
      uid: sbUser.id,
      displayName: rawName,
      email,
      role,
      isBlocked: false,
      preferredCurrency: 'INR',
      travelStyle: 'balanced',
      homeAirport: '',
      createdAt: sbUser.created_at,
    },
    defaultPrivateInfo: {
      uid: sbUser.id,
      email,
    },
  };
}

function getReadableSupabaseError(error: unknown): string {
  const raw =
    error instanceof Error
      ? error.message.trim()
      : typeof error === 'object' &&
          error !== null &&
          'message' in error &&
          typeof (error as { message?: unknown }).message === 'string'
        ? (error as { message: string }).message.trim()
        : '';

  if (!raw) {
    return 'Something went wrong. Please try again.';
  }

  const lower = raw.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Wrong email or password';
  }
  if (lower.includes('email not confirmed')) {
    return 'Please confirm your email address from your inbox before signing in.';
  }
  if (
    lower.includes('user already registered') ||
    lower.includes('already been registered')
  ) {
    return 'Email already registered';
  }
  if (lower.includes('password should be at least')) {
    return 'Password must be at least 6 characters.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (lower.includes('unable to validate email')) {
    return 'Please enter a valid email address.';
  }

  return raw;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isGuest, setIsGuest] = useState<boolean>(() => readGuestPreference());
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [conversationsLoading, setConversationsLoading] = useState(false);

  const loadConversationsForUser = useCallback(async (uid: string) => {
    setConversationsLoading(true);
    try {
      const convs = await listUserConversations(uid);
      setConversations(convs);
    } catch {
      setConversations([]);
    } finally {
      setConversationsLoading(false);
    }
  }, []);

  const hydrateAuthenticatedUser = useCallback(
    async (sbUser: SupabaseUser) => {
      const mapped = mapSupabaseUser(sbUser);
      setUser(mapped.authUser);
      setProfile((prev) =>
        prev && prev.uid === mapped.authUser.uid ? prev : mapped.defaultProfile,
      );
      setPrivateInfo(mapped.defaultPrivateInfo);
      setIsGuest(false);
      writeGuestPreference(false);

      void loadConversationsForUser(mapped.authUser.uid);

      try {
        const backendSession = await fetchCurrentSession();
        if (backendSession.blocked) {
          await supabase.auth.signOut().catch(() => {});
          setUser(null);
          setProfile(null);
          setPrivateInfo(null);
          setConversations([]);
          setAuthError(
            backendSession.error ||
              'Your account has been blocked by an administrator.',
          );
          return;
        }
        if (backendSession.authenticated && backendSession.profile) {
          setProfile(backendSession.profile);
        }
        if (backendSession.authenticated && backendSession.privateInfo) {
          setPrivateInfo(backendSession.privateInfo);
        }
      } catch {
        // Keep Supabase-authenticated session active even if optional backend DB sync is offline
      }
    },
    [loadConversationsForUser],
  );

  useEffect(() => {
    let mounted = true;

    async function initAuth() {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (!mounted) return;
        if (!error && data.session?.user) {
          await hydrateAuthenticatedUser(data.session.user);
        } else {
          setUser(null);
          setProfile(null);
          setPrivateInfo(null);
          setConversations([]);
          setIsGuest(readGuestPreference());
        }
      } catch {
        if (mounted) {
          setUser(null);
          setIsGuest(readGuestPreference());
        }
      } finally {
        if (mounted) {
          setAuthReady(true);
        }
      }
    }

    void initAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;

      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryMode(true);
        setAuthError(null);
        setAuthNotice('Enter a new password for your TOURISTA AI account.');
        return;
      }

      if (event === 'SIGNED_OUT' || !session?.user) {
        setUser(null);
        setProfile(null);
        setPrivateInfo(null);
        setConversations([]);
        setIsGuest(readGuestPreference());
        return;
      }

      if (
        event === 'SIGNED_IN' ||
        event === 'TOKEN_REFRESHED' ||
        event === 'USER_UPDATED'
      ) {
        void hydrateAuthenticatedUser(session.user);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [hydrateAuthenticatedUser]);

  const signUpWithEmail = useCallback(
    async (
      email: string,
      pass: string,
      name: string,
    ): Promise<{ needsEmailConfirmation: boolean }> => {
      setSigningIn(true);
      setAuthError(null);
      setAuthNotice(null);
      try {
        const cleanEmail = email.trim().toLowerCase();
        const cleanName = name.trim();
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password: pass,
          options: {
            emailRedirectTo: window.location.origin,
            data: {
              full_name: cleanName,
              display_name: cleanName,
            },
          },
        });

        if (error) {
          throw error;
        }

        if (
          data.user &&
          Array.isArray(data.user.identities) &&
          data.user.identities.length === 0
        ) {
          throw new Error('Email already registered');
        }

        if (data.session?.user) {
          await hydrateAuthenticatedUser(data.session.user);
          return { needsEmailConfirmation: false };
        }

        setAuthNotice(
          'Account created! Please check your email inbox to confirm your account, then sign in.',
        );
        return { needsEmailConfirmation: true };
      } catch (error) {
        const message = getReadableSupabaseError(error);
        setAuthError(message);
        throw new Error(message);
      } finally {
        setSigningIn(false);
      }
    },
    [hydrateAuthenticatedUser],
  );

  const signInWithEmail = useCallback(
    async (email: string, pass: string) => {
      setSigningIn(true);
      setAuthError(null);
      setAuthNotice(null);
      try {
        const cleanEmail = email.trim().toLowerCase();
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password: pass,
        });

        if (error) {
          throw error;
        }

        if (!data.session?.user) {
          throw new Error('Unable to start session. Please try again.');
        }

        setPasswordRecoveryMode(false);
        await hydrateAuthenticatedUser(data.session.user);
      } catch (error) {
        const message = getReadableSupabaseError(error);
        setAuthError(message);
        throw new Error(message);
      } finally {
        setSigningIn(false);
      }
    },
    [hydrateAuthenticatedUser],
  );

  const sendPasswordResetEmail = useCallback(async (email: string) => {
    setSigningIn(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      const cleanEmail = email.trim().toLowerCase();
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: window.location.origin,
      });
      if (error) {
        throw error;
      }
      setAuthNotice(
        'Password reset link sent! Check your email inbox and click the link to choose a new password.',
      );
    } catch (error) {
      const message = getReadableSupabaseError(error);
      setAuthError(message);
      throw new Error(message);
    } finally {
      setSigningIn(false);
    }
  }, []);

  const completePasswordReset = useCallback(
    async (newPassword: string) => {
      setSigningIn(true);
      setAuthError(null);
      setAuthNotice(null);
      try {
        const { data, error } = await supabase.auth.updateUser({
          password: newPassword,
        });
        if (error) {
          throw error;
        }
        setPasswordRecoveryMode(false);
        if (data.user) {
          await hydrateAuthenticatedUser(data.user);
        }
      } catch (error) {
        const message = getReadableSupabaseError(error);
        setAuthError(message);
        throw new Error(message);
      } finally {
        setSigningIn(false);
      }
    },
    [hydrateAuthenticatedUser],
  );

  const continueAsGuest = useCallback(() => {
    setAuthError(null);
    setAuthNotice(null);
    writeGuestPreference(true);
    setIsGuest(true);
  }, []);

  const exitGuestToLogin = useCallback(() => {
    setAuthError(null);
    setAuthNotice(null);
    writeGuestPreference(false);
    setIsGuest(false);
  }, []);

  const signOut = useCallback(async () => {
    setAuthError(null);
    setAuthNotice(null);
    setPasswordRecoveryMode(false);
    try {
      await supabase.auth.signOut();
    } catch {
      // Clear local session state even if network request fails
    } finally {
      writeGuestPreference(false);
      setUser(null);
      setIsGuest(false);
      setProfile(null);
      setPrivateInfo(null);
      setConversations([]);
      setConversationsLoading(false);
    }
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const clearAuthNotice = useCallback(() => {
    setAuthNotice(null);
  }, []);

  const clearPasswordRecoveryMode = useCallback(() => {
    setPasswordRecoveryMode(false);
  }, []);

  const refreshConversations = useCallback(async () => {
    if (!user) return;
    await loadConversationsForUser(user.uid);
  }, [loadConversationsForUser, user]);

  const savePreferences = useCallback(
    async (prefs: {
      displayName: string;
      preferredCurrency: CurrencyCode;
      travelStyle: TravelStyle;
      homeAirport?: string;
    }) => {
      if (!user) throw new Error('Please sign in to save preferences.');
      const trimmedName = prefs.displayName.trim();
      await updateUserProfilePreferences(user.uid, {
        ...prefs,
        displayName: trimmedName,
      });
      await supabase.auth
        .updateUser({
          data: {
            full_name: trimmedName,
            display_name: trimmedName,
          },
        })
        .catch(() => {});

      setUser((prev) =>
        prev ? { ...prev, displayName: trimmedName } : prev,
      );
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              displayName: trimmedName,
              preferredCurrency: prefs.preferredCurrency,
              travelStyle: prefs.travelStyle,
              homeAirport: prefs.homeAirport?.trim() ?? '',
            }
          : {
              uid: user.uid,
              displayName: trimmedName,
              email: user.email,
              role: user.role,
              preferredCurrency: prefs.preferredCurrency,
              travelStyle: prefs.travelStyle,
              homeAirport: prefs.homeAirport?.trim() ?? '',
            },
      );
    },
    [user],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        isGuest,
        authReady,
        signingIn,
        authError,
        authNotice,
        passwordRecoveryMode,
        profile,
        privateInfo,
        conversations,
        conversationsLoading,
        signUpWithEmail,
        signInWithEmail,
        sendPasswordResetEmail,
        completePasswordReset,
        continueAsGuest,
        exitGuestToLogin,
        signOut,
        clearAuthError,
        clearAuthNotice,
        clearPasswordRecoveryMode,
        refreshConversations,
        savePreferences,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
