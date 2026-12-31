import { FormEvent, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  LogIn,
  Moon,
  Sparkles,
  Sun,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage, LanguageCode } from '../contexts/LanguageContext';
import { useTheme } from '../contexts/ThemeContext';
import { BackgroundSlideshow } from '../components/ui/BackgroundSlideshow';
import { BrandMark } from '../components/ui/BrandMark';
import { Button } from '../components/ui/Button';
import { ErrorBanner } from '../components/ui/ErrorState';
import { Input } from '../components/ui/Input';

export function LoginPage() {
  const {
    signInWithEmail,
    signUpWithEmail,
    sendPasswordResetEmail,
    completePasswordReset,
    continueAsGuest,
    signingIn,
    authError,
    authNotice,
    passwordRecoveryMode,
    clearAuthError,
    clearAuthNotice,
    clearPasswordRecoveryMode,
  } = useAuth();

  const [tab, setTab] = useState<'login' | 'register' | 'forgot'>(() =>
    passwordRecoveryMode ? 'forgot' : 'login',
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { language, setLanguage, t } = useLanguage();
  const { theme, setTheme } = useTheme();

  useEffect(() => {
    if (passwordRecoveryMode) {
      setTab('forgot');
    }
  }, [passwordRecoveryMode]);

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
      if (!newPassword) {
        setValidationError('Please enter a new password.');
        return;
      }
      if (newPassword.length < 6) {
        setValidationError('New password must be at least 6 characters.');
        return;
      }

      setSubmitting(true);
      try {
        await completePasswordReset(newPassword);
      } catch {
        // Error stored in AuthContext
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setValidationError('Please enter your email address.');
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      setValidationError('Please enter a valid email address.');
      return;
    }

    if (tab === 'forgot') {
      setSubmitting(true);
      try {
        await sendPasswordResetEmail(cleanEmail);
      } catch {
        // Error stored in AuthContext
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!password) {
      setValidationError('Please enter a password.');
      return;
    }

    if (password.length < 6) {
      setValidationError('Password must be at least 6 characters.');
      return;
    }

    if (tab === 'register') {
      const cleanName = fullName.trim();
      if (!cleanName) {
        setValidationError('Please enter your full name.');
        return;
      }
      if (password !== confirmPassword) {
        setValidationError('Passwords do not match.');
        return;
      }

      setSubmitting(true);
      try {
        const result = await signUpWithEmail(cleanEmail, password, cleanName);
        if (result.needsEmailConfirmation) {
          setTab('login');
          setPassword('');
          setConfirmPassword('');
        }
      } catch {
        // Error stored in AuthContext
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    try {
      await signInWithEmail(cleanEmail, password);
    } catch {
      // Error stored in AuthContext
    } finally {
      setSubmitting(false);
    }
  };

  const isBusy = signingIn || submitting;
  const errorTitle =
    tab === 'register'
      ? 'Sign-up Error'
      : tab === 'forgot'
        ? 'Reset Password Error'
        : 'Sign-in Error';
  const showResetPasswordShortcut = Boolean(
    authError && authError.toLowerCase().includes('email already registered'),
  );
  const showCreateAccountShortcut = Boolean(
    authError && authError.toLowerCase().includes('account not found'),
  );

  return (
    <div className="min-h-screen min-h-[100dvh] relative flex flex-col justify-between bg-[#0B1615] text-[#222222] dark:text-[#F8FAFC] transition-colors selection:bg-[#176B58]/20 overflow-x-hidden">
      <BackgroundSlideshow showCaption overlayStrength="auth" />

      {/* Top Header Bar */}
      <header className="relative z-10 w-full max-w-5xl mx-auto px-3 sm:px-6 h-16 sm:h-20 pt-safe flex items-center justify-between gap-2 shrink-0">
        <div className="bg-white/90 dark:bg-[#0F172A]/80 backdrop-blur-md px-2.5 sm:px-3 py-1.5 rounded-xl border border-white/40 dark:border-white/10 shadow-sm min-w-0 shrink">
          <BrandMark size="sm" />
        </div>

        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          {/* Language Selector */}
          <div className="flex items-center gap-1 bg-white dark:bg-[#1E293B] border border-neutral-200 dark:border-neutral-800 rounded-lg px-2 sm:px-2.5 min-h-[44px] md:min-h-0 md:py-1 text-xs font-medium text-[#222222] dark:text-[#F8FAFC] shadow-2xs">
            <Globe className="w-3.5 h-3.5 text-[#176B58] dark:text-emerald-400 shrink-0" />
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageCode)}
              aria-label="Select language"
              className="bg-transparent text-xs text-[#222222] dark:text-[#F8FAFC] focus:outline-none cursor-pointer"
            >
              <option value="en" className="bg-white dark:bg-[#1E293B]">English</option>
              <option value="kn" className="bg-white dark:bg-[#1E293B]">ಕನ್ನಡ</option>
              <option value="hi" className="bg-white dark:bg-[#1E293B]">हिन्दी</option>
            </select>
          </div>

          {/* Theme Quick Toggle */}
          <div className="flex items-center bg-white dark:bg-[#1E293B] border border-neutral-200 dark:border-neutral-800 rounded-lg p-0.5 shadow-2xs">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`min-w-[40px] min-h-[40px] md:min-w-0 md:min-h-0 flex items-center justify-center p-1.5 rounded-md transition-colors ${
                theme === 'light'
                  ? 'bg-neutral-100 text-[#176B58]'
                  : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200'
              }`}
              title="Light Mode"
              aria-label="Light Mode"
            >
              <Sun className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`min-w-[40px] min-h-[40px] md:min-w-0 md:min-h-0 flex items-center justify-center p-1.5 rounded-md transition-colors ${
                theme === 'dark'
                  ? 'bg-neutral-800 text-emerald-400'
                  : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200'
              }`}
              title="Dark Mode"
              aria-label="Dark Mode"
            >
              <Moon className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-4 sm:py-8">
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-md sm:max-w-lg bg-white/90 dark:bg-[#0F172A]/82 backdrop-blur-xl border border-white/50 dark:border-white/15 rounded-2xl shadow-2xl p-5 sm:p-8 space-y-5 transition-all"
        >
          {/* Card Title & Icon */}
          <div className="text-center space-y-1.5">
            <div className="inline-flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-[#ECF4F2] dark:bg-[#176B58]/30 text-[#176B58] dark:text-emerald-300 mb-0.5 shadow-xs">
              {tab === 'forgot' ? (
                <KeyRound className="w-5 h-5 sm:w-6 sm:h-6" />
              ) : (
                <Sparkles className="w-5 h-5 sm:w-6 sm:h-6" />
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#222222] dark:text-[#F8FAFC]">
              {tab === 'login'
                ? 'Sign in to TOURISTA AI'
                : tab === 'register'
                  ? 'Create Your Account'
                  : passwordRecoveryMode
                    ? 'Set New Password'
                    : 'Reset Password'}
            </h1>
            <p className="text-xs sm:text-sm font-semibold bg-gradient-to-r from-[#176B58] via-emerald-500 to-teal-500 dark:from-emerald-300 dark:via-teal-200 dark:to-cyan-300 bg-clip-text text-transparent animate-gradient-text">
              {tab === 'login'
                ? t('tagline')
                : tab === 'register'
                  ? 'Sign up to save your trips, chats, and personal travel preferences.'
                  : passwordRecoveryMode
                    ? 'Choose a strong new password for your TOURISTA AI account.'
                    : 'Enter your registered email and we will send a password reset link.'}
            </p>
          </div>

          {/* Segmented Mode Selector */}
          <div className="grid grid-cols-2 p-1 bg-neutral-100 dark:bg-neutral-800/80 rounded-xl text-xs font-semibold">
            <button
              type="button"
              onClick={() => switchTab('login')}
              className={`min-h-[44px] md:min-h-0 py-2 rounded-lg transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer ${
                tab === 'login'
                  ? 'bg-white dark:bg-[#151D2C] text-[#176B58] dark:text-emerald-400 shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </button>
            <button
              type="button"
              onClick={() => switchTab('register')}
              className={`min-h-[44px] md:min-h-0 py-2 rounded-lg transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer ${
                tab === 'register'
                  ? 'bg-white dark:bg-[#151D2C] text-[#176B58] dark:text-emerald-400 shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Create Account</span>
            </button>
          </div>

          {/* Success / Info Notice */}
          {authNotice && (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/30 p-3 text-xs text-emerald-800 dark:text-emerald-300 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
              <div className="flex-1">{authNotice}</div>
            </div>
          )}

          {/* Error Feedback */}
          {validationError && (
            <div className="rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <div className="flex-1">{validationError}</div>
            </div>
          )}

          {authError && (
            <div className="space-y-2.5">
              <ErrorBanner
                title={errorTitle}
                message={authError}
                onDismiss={clearAuthError}
              />

              {showResetPasswordShortcut && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  fullWidth
                  leftIcon={<KeyRound className="w-3.5 h-3.5 text-[#176B58] dark:text-emerald-400" />}
                  onClick={() => switchTab('forgot')}
                >
                  Reset Password
                </Button>
              )}

              {showCreateAccountShortcut && tab === 'forgot' && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  fullWidth
                  leftIcon={<UserPlus className="w-3.5 h-3.5 text-[#176B58] dark:text-emerald-400" />}
                  onClick={() => switchTab('register')}
                >
                  Create Account
                </Button>
              )}
            </div>
          )}

          {/* Email / Password / Forgot Form */}
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
            {tab === 'register' && (
              <Input
                label="Full Name"
                placeholder="e.g. Alex Johnson"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                disabled={isBusy}
                autoComplete="name"
                required
              />
            )}

            {!(tab === 'forgot' && passwordRecoveryMode) && (
              <Input
                type="email"
                label="Email Address"
                placeholder="alex@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (validationError) setValidationError(null);
                  if (authError) clearAuthError();
                }}
                disabled={isBusy}
                autoComplete="email"
                inputMode="email"
                required
              />
            )}

            {tab === 'forgot' ? (
              passwordRecoveryMode ? (
                <div className="relative">
                  <Input
                    type={showNewPassword ? 'text' : 'password'}
                    label="New Password"
                    placeholder="••••••••"
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      if (validationError) setValidationError(null);
                    }}
                    disabled={isBusy}
                    autoComplete="new-password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    className="absolute right-3 top-[34px] text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 p-1 cursor-pointer"
                    aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              ) : null
            ) : (
              <div className="space-y-1.5">
                <div className="relative">
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    label="Password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (validationError) setValidationError(null);
                    }}
                    disabled={isBusy}
                    autoComplete={tab === 'register' ? 'new-password' : 'current-password'}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-[34px] text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 p-1 cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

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
              <div className="relative">
                <Input
                  type={showConfirmPassword ? 'text' : 'password'}
                  label="Confirm Password"
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (validationError) setValidationError(null);
                  }}
                  disabled={isBusy}
                  autoComplete="new-password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  className="absolute right-3 top-[34px] text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 p-1 cursor-pointer"
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={submitting}
              disabled={isBusy}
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

          {/* Divider + Continue as Guest */}
          <div className="space-y-3">
            <div className="relative flex items-center">
              <div className="flex-grow border-t border-neutral-200 dark:border-neutral-800" />
              <span className="flex-shrink mx-3 text-[11px] text-neutral-400 dark:text-neutral-500 font-medium uppercase tracking-wider">
                or
              </span>
              <div className="flex-grow border-t border-neutral-200 dark:border-neutral-800" />
            </div>

            <Button
              type="button"
              variant="secondary"
              size="lg"
              fullWidth
              leftIcon={<Compass className="w-4 h-4 text-[#176B58] dark:text-emerald-400" />}
              onClick={continueAsGuest}
              disabled={isBusy}
            >
              Continue as Guest
            </Button>
            <p className="text-[11px] text-center text-neutral-500 dark:text-neutral-400">
              Chat with TOURISTA AI and explore places immediately — no account needed.
            </p>
          </div>

          {/* Footer Switch Link */}
          <div className="flex items-center justify-center text-xs pt-2 border-t border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400">
            {tab === 'login' ? (
              <button
                type="button"
                onClick={() => switchTab('register')}
                className="text-[#176B58] dark:text-emerald-400 font-medium hover:underline cursor-pointer"
              >
                New here? Create an account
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
        </motion.div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full max-w-5xl mx-auto px-4 py-4 text-center text-xs text-white/75 shrink-0">
        TOURISTA AI · {t('tagline')}
      </footer>
    </div>
  );
}
