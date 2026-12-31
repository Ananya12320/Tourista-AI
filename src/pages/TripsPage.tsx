import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Briefcase, Calendar, DollarSign, LogIn, MapPin, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { deleteTrip, listUserTrips } from '../services/mongoService';
import { Trip } from '../types';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorBanner } from '../components/ui/ErrorState';
import { SkeletonBlock } from '../components/ui/LoadingState';

export function TripsPage() {
  const navigate = useNavigate();
  const { user, signingIn, exitGuestToLogin } = useAuth();

  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setTrips([]);
      return;
    }
    setLoading(true);
    listUserTrips(user.uid)
      .then((loaded) => setTrips(loaded))
      .catch((err) =>
        setError(
          err instanceof Error ? err.message : 'Unable to load saved trips.',
        ),
      )
      .finally(() => setLoading(false));
  }, [user]);

  const handleDelete = async (id: string) => {
    setError(null);
    setDeletingId(id);
    try {
      await deleteTrip(id);
      setTrips((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to delete trip record.',
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 lg:px-8 py-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#222222]">
              My Trips
            </h1>
            <p className="mt-1 text-sm text-[#5C636A]">
              Manage your saved travel plans, itineraries, and estimated budgets.
            </p>
          </div>
          <Button
            variant="primary"
            size="md"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={() => navigate('/planner')}
          >
            New Trip
          </Button>
        </div>

        {error && (
          <ErrorBanner
            title="Could not update trips"
            message={error}
            onDismiss={() => setError(null)}
          />
        )}

        {!user ? (
          <EmptyState
            icon={<Briefcase className="w-5 h-5" />}
            title="Sign in to view your saved trips"
            description="Saved trip records and budget plans are securely synchronized in your MongoDB Atlas account."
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
        ) : loading ? (
          <div className="border border-[#E5E7EB] rounded-[14px] p-6 bg-white">
            <SkeletonBlock lines={5} />
          </div>
        ) : trips.length === 0 ? (
          <EmptyState
            icon={<Briefcase className="w-5 h-5" />}
            title="No saved trips yet"
            description="Use the AI Travel Planner or Destination Discovery to create and save your first trip record."
            action={
              <Button
                variant="secondary"
                size="md"
                onClick={() => navigate('/planner')}
              >
                Open Travel Planner
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {trips.map((trip) => (
              <div
                key={trip.id}
                className="border border-[#E5E7EB] rounded-[14px] bg-white p-6 space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-semibold text-[#222222]">
                        {trip.title}
                      </h2>
                      <p className="text-xs text-[#5C636A] flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3.5 h-3.5 text-[#176B58]" />
                        <span>{trip.destination}</span>
                      </p>
                    </div>
                    <span className="text-xs font-medium uppercase bg-[#ECF4F2] text-[#176B58] px-2.5 py-1 rounded-md">
                      {trip.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 text-xs text-[#5C636A]">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#5C636A]" />
                      <span>{trip.startDate || 'Dates flexible'}</span>
                    </div>
                    <div className="flex items-center gap-1.5 tabular-nums">
                      <span className="font-semibold text-[#222222]">
                        {trip.estimatedBudget !== undefined
                          ? `${trip.currency} ${trip.estimatedBudget.toLocaleString()}`
                          : 'Budget TBD'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#E5E7EB] flex items-center justify-between gap-3">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      navigate('/', {
                        state: {
                          initialPrompt: `Review and refine my saved trip plan for ${trip.destination} (${trip.title}). Budget: ${trip.currency} ${trip.estimatedBudget ?? 'TBD'}.`,
                        },
                      })
                    }
                  >
                    Open in Chat
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    loading={deletingId === trip.id}
                    leftIcon={<Trash2 className="w-3.5 h-3.5 text-[#5C636A]" />}
                    onClick={() => void handleDelete(trip.id)}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
