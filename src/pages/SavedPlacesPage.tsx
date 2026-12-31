import { useNavigate } from 'react-router-dom';
import { Bookmark, Compass, LogIn, MapPin } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';

export function SavedPlacesPage() {
  const navigate = useNavigate();
  const { user, signingIn, exitGuestToLogin } = useAuth();

  return (
    <div className="flex-1 overflow-y-auto px-4 lg:px-8 py-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#222222]">
            Saved Places & Recommendations
          </h1>
          <p className="mt-1 text-sm text-[#5C636A]">
            Pin your favorite restaurants, hotels, and landmarks discovered during AI planning.
          </p>
        </div>

        {!user ? (
          <EmptyState
            icon={<Bookmark className="w-5 h-5" />}
            title="Sign in to view saved places"
            description="Your pinned travel recommendations and favorites are saved securely per account."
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
          <EmptyState
            icon={<Bookmark className="w-5 h-5" />}
            title="No saved places yet"
            description="When chatting with TOURISTA AI, ask for specific restaurants or sights and save them to your collection."
            action={
              <Button
                variant="primary"
                size="md"
                leftIcon={<Compass className="w-4 h-4" />}
                onClick={() => navigate('/discover')}
              >
                Explore Destinations
              </Button>
            }
          />
        )}
      </div>
    </div>
  );
}
