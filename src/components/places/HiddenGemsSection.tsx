import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Gem, RefreshCw } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { fetchHiddenGems, savePlace } from '../../services/mongoService';
import { extractCityKey, findHiddenGemsNear } from '../../utils/hiddenGems';
import { DEFAULT_SEED_PLACES } from '../../data/seedPlaces';
import { HiddenGemCard, HiddenGemItem } from './HiddenGemCard';

interface HiddenGemsSectionProps {
  cityOrPlace: string;
  excludePlaceName?: string;
  maxKm?: number;
  title?: string;
  compact?: boolean;
  onNotice?: (message: string) => void;
}

export function HiddenGemsSection({
  cityOrPlace,
  excludePlaceName,
  maxKm = 10,
  title = 'Hidden Gems Nearby (within 10 km)',
  compact = true,
  onNotice,
}: HiddenGemsSectionProps) {
  const navigate = useNavigate();
  const { user, exitGuestToLogin } = useAuth();
  const [gems, setGems] = useState<HiddenGemItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const cityKey = extractCityKey(cityOrPlace) || cityOrPlace.trim();
    setLoading(true);
    setError(null);

    const excludeKey = (excludePlaceName || '').trim().toLowerCase();
    const excludeCurrent = (list: HiddenGemItem[]) =>
      excludeKey
        ? list.filter((g) => g.name.trim().toLowerCase() !== excludeKey)
        : list;

    fetchHiddenGems({ city: cityKey || undefined, maxKm })
      .then((items) => {
        if (!active) return;
        const filtered = excludeCurrent(findHiddenGemsNear(items, cityOrPlace, maxKm));
        if (filtered.length > 0) {
          setGems(filtered);
        } else {
          const seedFallback = excludeCurrent(
            findHiddenGemsNear(
              DEFAULT_SEED_PLACES.map((p) => ({
                ...p,
                mongoId: p.slug,
              })),
              cityOrPlace,
              maxKm,
            ),
          );
          setGems(seedFallback);
        }
      })
      .catch(() => {
        if (!active) return;
        const seedFallback = excludeCurrent(
          findHiddenGemsNear(
            DEFAULT_SEED_PLACES.map((p) => ({
              ...p,
              mongoId: p.slug,
            })),
            cityOrPlace,
            maxKm,
          ),
        );
        if (seedFallback.length > 0) {
          setGems(seedFallback);
        } else {
          setError('Could not load nearby hidden gems.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [cityOrPlace, excludePlaceName, maxKm, attempt]);

  const handleSave = async (gem: HiddenGemItem) => {
    if (!user) {
      onNotice?.('Sign in to save hidden gems to your account.');
      exitGuestToLogin();
      return;
    }
    await savePlace({
      name: gem.name,
      city: gem.city,
      location: gem.location || gem.city,
      category: gem.type || 'Hidden Gem',
      description: gem.description,
      bestTime: gem.bestTimeToVisit || gem.bestTime,
      bestTimeToVisit: gem.bestTimeToVisit || gem.bestTime,
      imageUrl: gem.imageUrl,
      isHiddenGem: true,
      crowdLevel: gem.crowdLevel,
      localTip: gem.localTip,
      distanceKm: gem.distanceKm,
    });
    onNotice?.(`Saved "${gem.name}" to Saved Places.`);
  };

  const handleAddToTrip = (gem: HiddenGemItem) => {
    navigate('/planner', {
      state: {
        destination: gem.city || gem.name,
        title: `Trip with ${gem.name}`,
      },
    });
  };

  if (!loading && !error && gems.length === 0) {
    return null;
  }

  return (
    <section className="space-y-3 pt-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Gem className="w-4 h-4 text-[#176B58] dark:text-emerald-400 shrink-0" />
          <h3 className="text-sm sm:text-base font-bold text-[#222222] dark:text-white truncate">
            {title}
          </h3>
        </div>
        {gems.length > 0 && (
          <span className="text-[11px] font-medium text-[#176B58] dark:text-emerald-300 shrink-0">
            {gems.length} quiet spots
          </span>
        )}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 min-[410px]:grid-cols-2 gap-3">
          <div className="h-44 rounded-2xl skeleton-shimmer" />
          <div className="h-44 rounded-2xl skeleton-shimmer" />
        </div>
      ) : error ? (
        <div className="rounded-xl border border-amber-300/60 bg-amber-50 dark:bg-amber-950/30 p-3 flex items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setAttempt((a) => a + 1)}
            className="min-h-[36px] inline-flex items-center gap-1 px-3 rounded-lg bg-amber-600 text-white font-semibold cursor-pointer shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      ) : (
        <div className={`grid grid-cols-1 min-[410px]:grid-cols-2 ${compact ? '' : 'lg:grid-cols-3'} gap-3`}>
          {gems.slice(0, compact ? 4 : 6).map((gem) => (
            <HiddenGemCard
              key={gem.mongoId || gem.name}
              gem={gem}
              compact={compact}
              onSave={handleSave}
              onAddToTrip={handleAddToTrip}
            />
          ))}
        </div>
      )}
    </section>
  );
}
