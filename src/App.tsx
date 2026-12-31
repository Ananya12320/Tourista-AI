import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { ErrorBoundary } from './components/ui/ErrorState';
import { PageLoader } from './components/ui/LoadingState';
import { PRIMARY_MODULES } from './config/navigation';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { AboutPage } from './pages/AboutPage';
import { AdminPage } from './pages/AdminPage';
import { BudgetPage } from './pages/BudgetPage';
import { ChatPage } from './pages/ChatPage';
import { ContactPage } from './pages/ContactPage';
import { DiscoverPage } from './pages/DiscoverPage';
import { FeedbackPage } from './pages/FeedbackPage';
import { HistoryPage } from './pages/HistoryPage';
import { LoginPage } from './pages/LoginPage';
import { ModuleFoundationPage } from './pages/ModuleFoundationPage';
import { PlannerPage } from './pages/PlannerPage';
import { ProfileSettingsPage } from './pages/ProfileSettingsPage';
import { SavedPlacesPage } from './pages/SavedPlacesPage';
import { SupportPage } from './pages/SupportPage';
import { TripsPage } from './pages/TripsPage';

function getModule(id: string) {
  return PRIMARY_MODULES.find((m) => m.id === id) ?? PRIMARY_MODULES[0];
}

function AuthenticatedApp() {
  const { user, isGuest, authReady, passwordRecoveryMode } = useAuth();

  if (!authReady) {
    return <PageLoader label="Checking authentication..." />;
  }

  // If user is neither signed in nor in guest mode, or completing password recovery, show login page
  if ((!user && !isGuest) || passwordRecoveryMode) {
    return <LoginPage />;
  }

  // After login, show the app
  return (
    <BrowserRouter>
      <AppShell>
        <Routes>
          <Route path="/" element={<ChatPage />} />
          <Route path="/chat" element={<ChatPage />} />
          <Route path="/chat/:conversationId" element={<ChatPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/discover" element={<DiscoverPage />} />
          <Route path="/trips" element={<TripsPage />} />
          <Route path="/saved-places" element={<SavedPlacesPage />} />
          <Route path="/planner" element={<PlannerPage />} />
          <Route
            path="/itinerary"
            element={
              <ModuleFoundationPage
                module={getModule('itinerary')}
                capabilities={[
                  'Generate day-by-day morning, afternoon, and evening schedules.',
                  'Balance landmark visits with neighborhood walks and dining windows.',
                  'Export and refine itinerary blocks conversationally.',
                ]}
                assistantPrompt="Create a detailed 4-day itinerary with morning, afternoon, and evening blocks that avoids rushing and groups nearby sights together."
              />
            }
          />
          <Route path="/budget" element={<BudgetPage />} />
          <Route
            path="/profile"
            element={<ProfileSettingsPage mode="profile" />}
          />
          <Route
            path="/settings"
            element={<ProfileSettingsPage mode="settings" />}
          />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/feedback" element={<FeedbackPage />} />
          <Route path="/support" element={<SupportPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <LanguageProvider>
          <AuthProvider>
            <AuthenticatedApp />
          </AuthProvider>
        </LanguageProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
