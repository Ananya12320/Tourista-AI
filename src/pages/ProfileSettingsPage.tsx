import { FormEvent, useEffect, useState } from 'react';
import { Check, LogIn, LogOut, Monitor, Moon, QrCode, Settings as SettingsIcon, Sun, User as UserIcon } from 'lucide-react';
import { SUPPORTED_CURRENCIES, TOKENS, TRAVEL_STYLES } from '../config/tokens';
import { useAuth } from '../contexts/AuthContext';
import { useTheme, ThemeMode } from '../contexts/ThemeContext';
import { CurrencyCode, TravelStyle } from '../types';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorBanner } from '../components/ui/ErrorState';
import { Input, Select } from '../components/ui/Input';
import { ShareAppModal } from '../components/ui/ShareAppModal';

interface ProfileSettingsPageProps {
  mode: 'profile' | 'settings';
}

export function ProfileSettingsPage({ mode }: ProfileSettingsPageProps) {
  const {
    user,
    profile,
    privateInfo,
    signingIn,
    exitGuestToLogin,
    savePreferences,
    signOut,
  } = useAuth();

  const { theme, setTheme } = useTheme();

  const [displayName, setDisplayName] = useState('');
  const [preferredCurrency, setPreferredCurrency] = useState<CurrencyCode>('INR');
  const [travelStyle, setTravelStyle] = useState<TravelStyle>('balanced');
  const [homeAirport, setHomeAirport] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setPreferredCurrency(profile.preferredCurrency);
      setTravelStyle(profile.travelStyle);
      setHomeAirport(profile.homeAirport ?? '');
    } else if (user) {
      setDisplayName(user.displayName || user.email?.split('@')[0] || 'Traveler');
    }
  }, [profile, user]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedBanner(false);
    setSaving(true);
    try {
      await savePreferences({
        displayName,
        preferredCurrency,
        travelStyle,
        homeAirport,
      });
      setSavedBanner(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save preferences.',
      );
    } finally {
      setSaving(false);
    }
  };

  const isProfile = mode === 'profile';

  return (
    <div className="flex-1 overflow-y-auto px-3.5 sm:px-4 lg:px-8 py-5 sm:py-8 bg-white dark:bg-[#0F172A] text-[#222222] dark:text-[#F8FAFC]">
      <div className="max-w-2xl mx-auto space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold">
            {isProfile ? 'User Profile' : 'Settings & Theme'}
          </h1>
          <p className="mt-1 text-sm text-[#5C636A] dark:text-[#94A3B8]">
            {isProfile
              ? 'Manage your traveler identity and default trip profile.'
              : 'Configure currency, travel style, theme appearance, and AI workspace preferences.'}
          </p>
        </div>

        {!user && isProfile ? (
          <EmptyState
            icon={<UserIcon className="w-5 h-5" />}
            title="Sign in to customize your account"
            description="Your profile and travel preferences are stored securely in MongoDB Atlas."
            action={
              <Button
                variant="primary"
                size="md"
                loading={signingIn}
                leftIcon={<LogIn className="w-4 h-4" />}
                onClick={exitGuestToLogin}
              >
                Sign In
              </Button>
            }
          />
        ) : (
          <div className="space-y-6">
            {!isProfile && (
              <div className="border border-[#E5E7EB] dark:border-[#334155] rounded-[14px] bg-white dark:bg-[#1E293B] p-4 sm:p-6 space-y-4">
                <h2 className="text-base font-semibold">Appearance Theme</h2>
                <p className="text-sm md:text-xs text-[#5C636A] dark:text-[#94A3B8]">
                  Choose how TOURISTA AI looks on your device.
                </p>

                <div className="grid grid-cols-3 gap-2 sm:gap-3">
                  {(
                    [
                      { id: 'light', label: 'Light', icon: <Sun className="w-4 h-4" /> },
                      { id: 'dark', label: 'Dark', icon: <Moon className="w-4 h-4" /> },
                      { id: 'system', label: 'System', icon: <Monitor className="w-4 h-4" /> },
                    ] as const
                  ).map((opt) => {
                    const active = theme === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setTheme(opt.id as ThemeMode)}
                        className={[
                          'flex flex-col items-center justify-center gap-1.5 min-h-[44px] p-3 sm:p-3.5 rounded-[12px] border text-xs font-medium transition-colors cursor-pointer min-w-0',
                          active
                            ? 'border-[#176B58] bg-[#ECF4F2] text-[#176B58] dark:bg-[#176B58]/20 dark:text-emerald-400'
                            : 'border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#0F172A] text-[#222222] dark:text-[#F8FAFC] hover:bg-[#F7F7F7] dark:hover:bg-[#334155]/40',
                        ].join(' ')}
                      >
                        {opt.icon}
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <form
              onSubmit={(e) => void handleSubmit(e)}
              className="border border-[#E5E7EB] dark:border-[#334155] rounded-[14px] bg-white dark:bg-[#1E293B] p-4 sm:p-6 space-y-5"
            >
              <h2 className="text-base font-semibold">Travel Preferences</h2>

              {error && (
                <ErrorBanner
                  title="Save failed"
                  message={error}
                  onDismiss={() => setError(null)}
                />
              )}

              {savedBanner && (
                <div className="flex items-center gap-2 rounded-[10px] border border-[#176B58]/25 bg-[#ECF4F2] px-4 py-2.5 text-sm text-[#176B58]">
                  <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Preferences saved successfully.</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Display Name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={TOKENS.limits.displayNameMax}
                  required
                />
                <Input
                  label="Account Email"
                  value={privateInfo?.email || user?.email || ''}
                  disabled
                  helperText="Managed via Account"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Select
                  label="Preferred Currency"
                  value={preferredCurrency}
                  onChange={(e) =>
                    setPreferredCurrency(e.target.value as CurrencyCode)
                  }
                >
                  {SUPPORTED_CURRENCIES.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </Select>

                <Select
                  label="Default Travel Style"
                  value={travelStyle}
                  onChange={(e) => setTravelStyle(e.target.value as TravelStyle)}
                >
                  {TRAVEL_STYLES.map((style) => (
                    <option key={style.value} value={style.value}>
                      {style.label}
                    </option>
                  ))}
                </Select>
              </div>

              <Input
                label="Home Airport (Optional)"
                placeholder="e.g., SFO, JFK, LHR"
                value={homeAirport}
                onChange={(e) => setHomeAirport(e.target.value.toUpperCase())}
                maxLength={TOKENS.limits.homeAirportMax}
                helperText="Used as a departure reference when estimating travel routes."
              />

              <div className="pt-2 flex items-center justify-end gap-3 border-t border-[#E5E7EB] dark:border-[#334155]">
                <Button type="submit" variant="primary" size="md" loading={saving}>
                  Save Preferences
                </Button>
              </div>
            </form>

            {user && (
              <div className="border border-[#E5E7EB] dark:border-[#334155] rounded-[14px] bg-white dark:bg-[#1E293B] p-6 space-y-4">
                <h2 className="text-base font-semibold">Account & Session</h2>
                <p className="text-xs text-[#5C636A] dark:text-[#94A3B8]">
                  Signed in as <span className="font-medium text-[#222222] dark:text-[#F8FAFC]">{user.email}</span>
                </p>
                <div className="pt-1">
                  <Button
                    variant="danger"
                    size="md"
                    leftIcon={<LogOut className="w-4 h-4" />}
                    onClick={() => void signOut()}
                  >
                    Log Out of TOURISTA AI
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {isProfile && (
          <div className="border border-[#E5E7EB] dark:border-[#334155] rounded-[14px] bg-white dark:bg-[#1E293B] p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <h2 className="text-base font-semibold">Share App</h2>
              <p className="text-xs text-[#5C636A] dark:text-[#94A3B8]">
                Show a QR code or copy the link to open TOURISTA AI on another phone.
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="md"
              leftIcon={<QrCode className="w-4 h-4 text-[#176B58] dark:text-emerald-400" />}
              onClick={() => setShareOpen(true)}
              className="w-full sm:w-auto shrink-0 min-h-[44px]"
            >
              Share App / QR Code
            </Button>
          </div>
        )}
      </div>

      <ShareAppModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
      />
    </div>
  );
}
