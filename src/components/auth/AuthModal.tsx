import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, Compass, KeyRound, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { BrandMark } from '../ui/BrandMark';
import { Button } from '../ui/Button';
import { ErrorBanner } from '../ui/ErrorState';
import { Input } from '../ui/Input';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: 'login' | 'register';
}

export function AuthModal({ isOpen, onClose, defaultTab = 'login' }: AuthModalProps) {
  const {
    isGuest,
    signInWithEmail,
    signUpWithEmail,
    sendPasswordResetEmail,
    completePasswordReset,
    continueAsGuest,
    authError,
    authNotice,
    passwordRecoveryMode,
    clearAuthError,
    clearAuthNotice,
    clearPasswordRecoveryMode,
  } = useAuth();

  const [tab, setTab] = useState<'login' | 'register' | 'forgot'>(defaultTab);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setTab(passwordRecoveryMode ? 'forgot' : defaultTab);
      setValidationError(null);
    }
  }, [isOpen, defaultTab, passwordRecoveryMode]);

  if (!isOpen) return null;

  const switchTab = (nextTab: 'login' | 'register' | 'forgot') => {
    clearAuthError();
    clearAuthNotice();
    if (nextTab !== 'forgot') {
      clearPasswordRecoveryMode();
    }
    setValidationError(null);
    setTab(nextTab);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    clearAuthError();
    clearAuthNotice();
    setValidationError(null);

    if (tab === 'forgot' && passwordRecoveryMode) {
      if (newPassword.length < 6) {
        setValidationError('New password must be at least 6 characters.');
        return;
      }

      setLoading(true);
      try {
        await completePasswordReset(newPassword);
        onClose();
      } catch {
        // Error stored in AuthContext
      } finally {
        setLoading(false);
      }
      return;
    }

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setValidationError('Please enter a valid email address.');
      return;
    }

    if (tab === 'forgot') {
      setLoading(true);
      try {
        await sendPasswordResetEmail(cleanEmail);
      } catch {
        // Error stored in AuthContext
      } finally {
        setLoading(false);
      }
      return;
    }

    if (password.length < 6) {
      setValidationError('Password must be at least 6 characters.');
      return;
    }

    if (tab === 'register') {
      if (!fullName.trim()) {
        setValidationError('Please enter your full name.');
        return;
      }
      if (password !== confirmPassword) {
        setValidationError('Passwords do not match.');
        return;
      }
    }

    setLoading(true);
    try {
      if (tab === 'login') {
        await signInWithEmail(cleanEmail, password);
        onClose();
      } else {
        const result = await signUpWithEmail(cleanEmail, password, fullName.trim());
        if (result.needsEmailConfirmation) {
          setTab('login');
          setPassword('');
          setConfirmPassword('');
        } else {
          onClose();
        }
      }
    } catch {
      // Error stored in AuthContext
    } finally {
      setLoading(false);
    }
  };

  const handleGuest = () => {
    continueAsGuest();
    onClose();
  };

  const errorTitle =
    tab === 'register'
      ? 'Sign-up Error'
      : tab === 'forgot'
        ? 'Reset Password Error'
        : 'Sign-in Error';
  const showResetPasswordShortcut = Boolean(
    authError && authError.toLowerCase().includes('email already registered'),
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#222222]/45 backdrop-blur-xs">
      <div className="bg-white dark:bg-[#0F172A] border border-[#E5E7EB] dark:border-[#334155] rounded-[16px] max-w-md w-full p-6 sm:p-8 space-y-5 shadow-2xl relative text-[#222222] dark:text-[#F8FAFC]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in dialog"
          className="absolute right-4 top-4 p-1 rounded-lg text-[#5C636A] dark:text-[#94A3B8] hover:bg-[#F7F7F7] dark:hover:bg-[#1E293B]"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="space-y-2 text-center">
          <div className="flex justify-center mb-2">
            <BrandMark size="lg" showText={false} />
          </div>
          <h2 className="text-xl font-semibold">
            {tab === 'login'
              ? 'Sign in to TOURISTA AI'
              : tab === 'register'
                ? 'Create your TOURISTA AI account'
                : passwordRecoveryMode
                  ? 'Set New Password'
                  : 'Reset Password'}
          </h2>
          <p className="text-xs text-[#5C636A] dark:text-[#94A3B8]">
            {tab === 'login'
              ? 'Sign in to save your trips and AI travel chat history.'
              : tab === 'register'
                ? 'Create an account to keep your trips and itineraries synced.'
                : passwordRecoveryMode
                  ? 'Enter a new password for your TOURISTA AI account.'
                  : 'Enter your registered email and we will send a reset link.'}
          </p>
        </div>

        {authNotice && (
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/30 p-3 text-xs text-emerald-800 dark:text-emerald-300 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
            <div className="flex-1">{authNotice}</div>
          </div>
        )}

        {validationError && (
          <ErrorBanner
            title={errorTitle}
            message={validationError}
            onDismiss={() => setValidationError(null)}
          />
        )}
        {authError && (
          <div className="space-y-2">
            <ErrorBanner title={errorTitle} message={authError} onDismiss={clearAuthError} />
            {showResetPasswordShortcut && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                fullWidth
                leftIcon={<KeyRound className="w-3.5 h-3.5 text-[#176B58]" />}
                onClick={() => switchTab('forgot')}
              >
                Reset Password
              </Button>
            )}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {tab === 'register' && (
            <Input
              label="Full Name"
              placeholder="e.g., Alex Johnson"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                if (validationError) setValidationError(null);
              }}
              required
            />
          )}

          {!(tab === 'forgot' && passwordRecoveryMode) && (
            <Input
              type="email"
              label="Email Address"
              placeholder="e.g., alex@example.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (validationError) setValidationError(null);
              }}
              required
            />
          )}

          {tab === 'forgot' ? (
            passwordRecoveryMode ? (
              <Input
                type="password"
                label="New Password"
                placeholder="••••••••"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                required
              />
            ) : null
          ) : (
            <div className="space-y-1.5">
              <Input
                type="password"
                label="Password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                required
              />
              {tab === 'login' && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => switchTab('forgot')}
                    className="text-xs font-medium text-[#176B58] dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
              )}
            </div>
          )}

          {tab === 'register' && (
            <Input
              type="password"
              label="Confirm Password"
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (validationError) setValidationError(null);
              }}
              required
            />
          )}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            loading={loading}
          >
            {tab === 'login'
              ? 'Sign In'
              : tab === 'register'
                ? 'Create Account'
                : passwordRecoveryMode
                  ? 'Update Password'
                  : 'Send Reset Link'}
          </Button>
        </form>

        {!isGuest && (
          <Button
            type="button"
            variant="secondary"
            size="md"
            fullWidth
            leftIcon={<Compass className="w-4 h-4 text-[#176B58]" />}
            onClick={handleGuest}
          >
            Continue as Guest
          </Button>
        )}

        <div className="flex items-center justify-center text-xs pt-2 border-t border-[#E5E7EB] dark:border-[#334155]">
          {tab === 'login' ? (
            <button
              type="button"
              onClick={() => switchTab('register')}
              className="text-[#176B58] dark:text-emerald-400 font-medium hover:underline cursor-pointer"
            >
              Create account
            </button>
          ) : (
            <button
              type="button"
              onClick={() => switchTab('login')}
              className="text-[#176B58] dark:text-emerald-400 font-medium hover:underline cursor-pointer"
            >
              {tab === 'forgot' ? 'Back to Sign In' : 'Already have an account? Sign in'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
