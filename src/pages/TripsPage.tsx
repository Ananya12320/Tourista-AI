import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Briefcase, Calendar, ChevronDown, ChevronUp, CloudSun, LogIn, MapPin, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { deleteTrip, listUserTrips, updateTrip } from '../services/mongoService';
import { ItineraryDay, Trip } from '../types';
import { buildDefaultItinerary } from '../utils/weather';
import { TripItineraryWeather } from '../components/trips/TripItineraryWeather';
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
  const [expandedTripId, setExpandedTripId] = useState<string | null>(null);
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

  const handleAcceptWeatherReplan = async (trip: Trip, nextItinerary: ItineraryDay[]) => {
    setError(null);
    const updated = await updateTrip(trip.id, { itinerary: nextItinerary });
    setTrips((prev) =>
      prev.map((t) => (t.id === trip.id ? { ...t, ...updated, itinerary: nextItinerary } : t)),
    );
  };

  return (
    <div className="flex-1 overflow-y-auto px-3.5 sm:px-4 lg:px-8 py-5 sm:py-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#222222] dark:text-[#F8FAFC]">
              My Trips
            </h1>
            <p className="mt-1 text-sm text-[#5C636A] dark:text-[#94A3B8]">
              Manage your saved travel plans, itineraries, and estimated budgets.
            </p>
          </div>
          <Button
            variant="primary"
            size="md"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={() => navigate('/planner')}
            className="w-full sm:w-auto shrink-0"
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
          <div className="border border-[#E5E7EB] dark:border-[#334155] rounded-[14px] p-5 sm:p-6 bg-white dark:bg-[#1E293B]">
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
          <div className="grid grid-cols-1 gap-4 sm:gap-5">
            {trips.map((trip) => {
              const isExpanded = expandedTripId === trip.id;
              const effectiveItinerary =
                trip.itinerary && trip.itinerary.length > 0
                  ? trip.itinerary
                  : buildDefaultItinerary(
                      trip.destination,
                      trip.estimatedBudget ?? 12000,
                      trip.startDate,
                      trip.endDate,
                    );
              return (
              <div
                key={trip.id}
                className="border border-[#E5E7EB] dark:border-[#334155] rounded-[14px] bg-white dark:bg-[#1E293B] p-4 sm:p-6 space-y-4 flex flex-col justify-between min-w-0"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-base sm:text-lg font-semibold text-[#222222] dark:text-[#F8FAFC] break-words">
                        {trip.title}
                      </h2>
                      <p className="text-sm md:text-xs text-[#5C636A] dark:text-[#94A3B8] flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3.5 h-3.5 text-[#176B58] dark:text-emerald-400 shrink-0" />
                        <span className="truncate">{trip.destination}</span>
                      </p>
                    </div>
                    <span className="text-xs font-medium uppercase bg-[#ECF4F2] dark:bg-[#176B58]/25 text-[#176B58] dark:text-emerald-400 px-2.5 py-1 rounded-md shrink-0">
                      {trip.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 text-sm md:text-xs text-[#5C636A] dark:text-[#94A3B8]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Calendar className="w-3.5 h-3.5 text-[#5C636A] dark:text-[#94A3B8] shrink-0" />
                      <span className="truncate">{trip.startDate || 'Dates flexible'}</span>
                    </div>
                    <div className="flex items-center gap-1.5 tabular-nums min-w-0">
                      <span className="font-semibold text-[#222222] dark:text-[#F8FAFC] truncate">
                        {trip.estimatedBudget !== undefined
                          ? `${trip.currency} ${trip.estimatedBudget.toLocaleString()}`
                          : 'Budget TBD'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#E5E7EB] dark:border-[#334155] flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant={isExpanded ? 'primary' : 'secondary'}
                      size="sm"
                      leftIcon={<CloudSun className="w-3.5 h-3.5" />}
                      rightIcon={isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      onClick={() => setExpandedTripId(isExpanded ? null : trip.id)}
                    >
                      Itinerary &amp; Weather
                    </Button>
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
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    loading={deletingId === trip.id}
                    leftIcon={<Trash2 className="w-3.5 h-3.5 text-[#5C636A] dark:text-[#94A3B8]" />}
                    onClick={() => void handleDelete(trip.id)}
                  >
                    Delete
                  </Button>
                </div>

                {isExpanded && (
                  <div className="pt-3 border-t border-[#E5E7EB] dark:border-[#334155]">
                    <TripItineraryWeather
                      destination={trip.destination}
                      startDate={trip.startDate}
                      endDate={trip.endDate}
                      currency={trip.currency}
                      itinerary={effectiveItinerary}
                      compact
                      onAcceptDayUpdate={(_updated, next) =>
                        handleAcceptWeatherReplan(trip, next)
                      }
                    />
                  </div>
                )}
              </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
