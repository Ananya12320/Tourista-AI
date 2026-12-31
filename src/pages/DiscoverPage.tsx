import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  Bookmark,
  Calendar,
  Camera,
  Compass,
  DollarSign,
  Eye,
  Gem,
  Images,
  Lightbulb,
  MapPin,
  Sparkles,
  X,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Input';
import { SafeImage } from '../components/ui/SafeImage';
import { ImagePreviewData, ImagePreviewModal } from '../components/ui/ImagePreviewModal';
import { HiddenGemCard, HiddenGemItem } from '../components/places/HiddenGemCard';
import { HiddenGemsSection } from '../components/places/HiddenGemsSection';
import { PhotoToPlaceModal } from '../components/places/PhotoToPlaceModal';
import { CatalogDestination, TRAVEL_CATALOG } from '../data/travelCatalog';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { CatalogPlaceItem, fetchPlacesCatalog, savePlace } from '../services/mongoService';
import { resolveDirectPlaceImageUrl } from '../utils/placeImages';
import {
  ExploreFilterMode,
  getCrowdBadgeStyle,
  matchesExploreFilter,
} from '../utils/hiddenGems';

const CATEGORIES = [
  'All',
  'Beaches',
  'Hill Stations & Waterfalls',
  'Mountains & Snow',
  'Historical Places & Palaces',
  'Temples & Cultural',
  'Coastal & Scenic',
] as const;

function mapCatalogCategory(rawType: string): CatalogDestination['category'] {
  const matched = CATEGORIES.find(
    (c) => c !== 'All' && c.toLowerCase() === rawType.trim().toLowerCase(),
  );
  if (matched && matched !== 'All') return matched;
  const lower = rawType.toLowerCase();
  if (lower.includes('beach')) return 'Beaches';
  if (lower.includes('waterfall') || lower.includes('hill') || lower.includes('zoo')) {
    return 'Hill Stations & Waterfalls';
  }
  if (lower.includes('mountain') || lower.includes('snow')) return 'Mountains & Snow';
  if (lower.includes('temple') || lower.includes('cultural') || lower.includes('shrine')) {
    return 'Temples & Cultural';
  }
  if (lower.includes('palace') || lower.includes('fort') || lower.includes('heritage')) {
    return 'Historical Places & Palaces';
  }
  return 'Coastal & Scenic';
}

function inferRegion(country?: string, location?: string): CatalogDestination['region'] {
  const hay = `${country || ''} ${location || ''}`.toLowerCase();
  if (hay.includes('italy') || hay.includes('france') || hay.includes('europe')) return 'Europe';
  if (hay.includes('usa') || hay.includes('canada') || hay.includes('america')) return 'Americas';
  return 'Asia';
}

function mongoPlaceToCatalogDestination(item: CatalogPlaceItem): CatalogDestination {
  const location = item.location || item.city || item.country || item.name;
  const safeImage =
    resolveDirectPlaceImageUrl(item.name, item.imageUrl, item.city) || '';
  return {
    id: item.mongoId || item.name.toLowerCase().replace(/\s+/g, '-'),
    name: item.name,
    country: item.country || 'India',
    location,
    region: inferRegion(item.country, location),
    category: mapCatalogCategory(item.type),
    badge: item.type || 'Featured Place',
    description:
      item.description || `Discover ${item.name} in ${item.city || location}.`,
    bestTimeToVisit: item.bestTime || 'October to March',
    estimatedBudget: item.budget || 'Varies by season',
    popularActivities:
      item.popularActivities && item.popularActivities.length > 0
        ? item.popularActivities
        : [`Explore ${item.name}`],
    imageUrl: safeImage,
    isHiddenGem: item.isHiddenGem,
    crowdLevel: item.crowdLevel,
    bestSeason: item.bestSeason,
    localTip: item.localTip,
    distanceKm: item.distanceKm,
    isIndoor: item.isIndoor,
    gallery: safeImage
      ? [
          {
            id: `${item.mongoId}_1`,
            url: safeImage,
            title: item.name,
            caption: item.description || item.name,
            tag: item.type || 'Destination',
          },
        ]
      : [],
  };
}

export function DiscoverPage() {
  const navigate = useNavigate();
  const { user, exitGuestToLogin } = useAuth();
  const { language, t } = useLanguage();

  const [search, setSearch] = useState('');
  const [selectedRegion, setSelectedRegion] = useState<string>('All');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [exploreFilter, setExploreFilter] = useState<ExploreFilterMode>('all');
  const [previewImage, setPreviewImage] = useState<ImagePreviewData | null>(null);
  const [selectedDest, setSelectedDest] = useState<CatalogDestination | null>(null);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [mongoPlaces, setMongoPlaces] = useState<CatalogPlaceItem[]>([]);

  useEffect(() => {
    let active = true;
    void fetchPlacesCatalog()
      .then((items) => {
        if (active && items.length > 0) {
          setMongoPlaces(items);
        }
      })
      .catch(() => {
        // Catalog falls back smoothly to TRAVEL_CATALOG
      });
    return () => {
      active = false;
    };
  }, []);

  const destinations = useMemo(() => {
    const merged: CatalogDestination[] = TRAVEL_CATALOG.map((dest) => ({ ...dest }));
    const indexByName = new Map<string, number>();
    merged.forEach((dest, idx) => {
      indexByName.set(dest.name.toLowerCase(), idx);
    });

    for (const item of mongoPlaces) {
      const key = item.name.trim().toLowerCase();
      const existingIdx = indexByName.get(key);
      if (existingIdx !== undefined) {
        const existing = merged[existingIdx];
        const directUrl = resolveDirectPlaceImageUrl(item.name, item.imageUrl, item.city);
        merged[existingIdx] = {
          ...existing,
          ...(directUrl && !existing.imageUrl.startsWith('data:') && !existing.imageUrl.startsWith('/assets/')
            ? { imageUrl: directUrl }
            : {}),
          ...(item.isHiddenGem !== undefined ? { isHiddenGem: item.isHiddenGem } : {}),
          ...(item.crowdLevel ? { crowdLevel: item.crowdLevel } : {}),
          ...(item.bestSeason ? { bestSeason: item.bestSeason } : {}),
          ...(item.localTip ? { localTip: item.localTip } : {}),
          ...(item.distanceKm !== undefined ? { distanceKm: item.distanceKm } : {}),
          ...(item.isIndoor !== undefined ? { isIndoor: item.isIndoor } : {}),
        };
      } else {
        const mapped = mongoPlaceToCatalogDestination(item);
        indexByName.set(key, merged.length);
        merged.push(mapped);
      }
    }
    return merged;
  }, [mongoPlaces]);

  const filtered = useMemo(() => {
    return destinations.filter((d) => {
      const matchQuery =
        !search.trim() ||
        d.name.toLowerCase().includes(search.toLowerCase()) ||
        d.country.toLowerCase().includes(search.toLowerCase()) ||
        d.location.toLowerCase().includes(search.toLowerCase()) ||
        d.description.toLowerCase().includes(search.toLowerCase());

      const matchRegion =
        selectedRegion === 'All' || d.region === selectedRegion;
      const matchCategory =
        selectedCategory === 'All' || d.category === selectedCategory;
      const matchMode = matchesExploreFilter(d, exploreFilter);

      return matchQuery && matchRegion && matchCategory && matchMode;
    });
  }, [destinations, search, selectedRegion, selectedCategory, exploreFilter]);

  const hiddenGemHighlights = useMemo<HiddenGemItem[]>(() => {
    return destinations
      .filter((d) => d.isHiddenGem)
      .filter((d) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          d.name.toLowerCase().includes(q) ||
          d.location.toLowerCase().includes(q) ||
          d.description.toLowerCase().includes(q)
        );
      })
      .map((d) => ({
        mongoId: d.id,
        name: d.name,
        city: d.location.split(',')[0]?.trim() || d.location,
        location: d.location,
        type: d.badge || d.category,
        description: d.description,
        bestTimeToVisit: d.bestTimeToVisit,
        bestSeason: d.bestSeason,
        crowdLevel: d.crowdLevel ?? 'Low',
        localTip: d.localTip,
        distanceKm: d.distanceKm,
        imageUrl: d.imageUrl,
      }));
  }, [destinations, search]);

  const handleSavePlace = async (item: {
    name: string;
    city?: string;
    location: string;
    category: string;
    description: string;
    bestTimeToVisit?: string;
    imageUrl?: string;
    isHiddenGem?: boolean;
    crowdLevel?: CatalogDestination['crowdLevel'];
    localTip?: string;
    distanceKm?: number;
  }) => {
    if (!user) {
      setToast('Please sign in to save places to your account.');
      exitGuestToLogin();
      return;
    }
    try {
      await savePlace({
        name: item.name,
        city: item.city || item.location,
        location: item.location,
        category: item.category,
        description: item.description,
        bestTime: item.bestTimeToVisit,
        bestTimeToVisit: item.bestTimeToVisit,
        imageUrl: item.imageUrl,
        isHiddenGem: item.isHiddenGem,
        crowdLevel: item.crowdLevel,
        localTip: item.localTip,
        distanceKm: item.distanceKm,
      });
      setToast(`Saved "${item.name}" to Saved Places.`);
    } catch {
      setToast('Could not save place right now. Please try again.');
    }
  };

  const handlePlanDestination = (name: string, location: string) => {
    navigate('/', {
      state: {
        initialPrompt: `Design a comprehensive 5-day travel itinerary and budget estimate for ${name}, ${location}, focusing on scenic highlights and practical day-by-day pacing.`,
      },
    });
  };

  const handleOpenPhoto = (dest: CatalogDestination) => {
    if (!dest.imageUrl) return;
    setPreviewImage({
      url: dest.imageUrl,
      title: dest.name,
      caption:
        language === 'kn' && dest.descriptionKn
          ? dest.descriptionKn
          : language === 'hi' && dest.descriptionHi
            ? dest.descriptionHi
            : dest.description,
      location: dest.location,
      category: dest.category,
    });
  };

  return (
    <div className="flex-1 overflow-y-auto px-3.5 sm:px-4 lg:px-8 py-5 sm:py-8 bg-neutral-50/50 dark:bg-[#0F172A] text-[#222222] dark:text-neutral-100 transition-colors">
      <div className="max-w-6xl mx-auto space-y-6 sm:space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#ECF4F2] dark:bg-[#176B58]/20 text-[#176B58] dark:text-emerald-400 mb-2">
              <Compass className="w-3.5 h-3.5" />
              <span>High-Resolution Travel Gallery</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#222222] dark:text-neutral-100">
              {t('explore') || 'Destination Discovery'}
            </h1>
            <p className="mt-1 text-sm text-[#5C636A] dark:text-neutral-400">
              Browse world-class destinations, quiet hidden gems, and verified photography across beaches, hills, and heritage.
            </p>
          </div>
          <Button
            variant="primary"
            size="md"
            leftIcon={<Camera className="w-4 h-4" />}
            onClick={() => setPhotoModalOpen(true)}
            className="w-full md:w-auto shrink-0 min-h-[44px]"
          >
            Identify Place from Photo
          </Button>
        </div>

        {toast && (
          <div className="rounded-xl border border-emerald-400/50 bg-emerald-50 dark:bg-emerald-950/35 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2">
            <span>{toast}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-xs font-semibold underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Explore Mode Filter Chips */}
        <div
          className="flex flex-nowrap items-center gap-2 overflow-x-auto pb-1 scrollbar-none"
          role="tablist"
          aria-label="Filter by place type and crowd level"
        >
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'famous', label: 'Famous' },
              { id: 'hidden', label: 'Hidden Gems' },
              { id: 'low-crowd', label: 'Low Crowd Only' },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              role="tab"
              aria-selected={exploreFilter === mode.id}
              onClick={() => setExploreFilter(mode.id)}
              className={`min-h-[44px] md:min-h-[36px] text-sm md:text-xs px-4 py-2 rounded-full whitespace-nowrap shrink-0 transition-all duration-150 font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
                exploreFilter === mode.id
                  ? 'bg-[#176B58] text-white shadow-sm'
                  : 'bg-white dark:bg-[#1E293B] text-neutral-700 dark:text-neutral-200 border border-neutral-300 dark:border-neutral-700 hover:border-[#176B58]/60'
              }`}
            >
              {mode.id === 'hidden' && <Gem className="w-3.5 h-3.5" />}
              <span>{mode.label}</span>
            </button>
          ))}
        </div>

        {/* Category Filter Chips */}
        <div className="flex flex-nowrap items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`min-h-[44px] md:min-h-0 text-sm md:text-xs px-4 md:px-3.5 py-2 md:py-1.5 rounded-full whitespace-nowrap shrink-0 transition-all duration-150 font-medium cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[#176B58] text-white shadow-xs'
                  : 'bg-white dark:bg-[#1E293B] text-neutral-600 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700 hover:border-[#176B58]/40'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Search & Region Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-white dark:bg-[#1E293B] p-4 rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-2xs">
          <div className="sm:col-span-2">
            <Input
              label="Search Destinations"
              placeholder="Search by city, beach, waterfalls, or state..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div>
            <Select
              label="Region"
              value={selectedRegion}
              onChange={(e) => setSelectedRegion(e.target.value)}
            >
              <option value="All">All Regions</option>
              <option value="Asia">Asia</option>
              <option value="Europe">Europe</option>
              <option value="Americas">Americas</option>
            </Select>
          </div>
        </div>

        {/* Destination Cards Grid: 1 col small phones, 2 cols larger phones/tablets, 3 cols desktop */}
        <div className="grid grid-cols-1 min-[410px]:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {filtered.map((dest, idx) => {
            const localizedDesc =
              language === 'kn' && dest.descriptionKn
                ? dest.descriptionKn
                : language === 'hi' && dest.descriptionHi
                  ? dest.descriptionHi
                  : dest.description;

            return (
              <div
                key={dest.id}
                className="flex flex-col justify-between border border-neutral-200 dark:border-neutral-800 rounded-2xl bg-white dark:bg-[#1E293B] overflow-hidden hover:border-[#176B58]/50 dark:hover:border-emerald-500/50 shadow-xs hover:shadow-md transition-all duration-200 min-w-0"
              >
                {/* Visual Photography */}
                <div className="relative">
                  <SafeImage
                    src={dest.imageUrl}
                    alt={dest.name}
                    location={dest.location}
                    aspectRatioClass="aspect-[16/10]"
                    category={dest.isHiddenGem ? 'Hidden Gem' : dest.category}
                    badge={dest.crowdLevel ? undefined : dest.badge}
                    loading={idx < 2 ? 'eager' : 'lazy'}
                    onPreview={dest.imageUrl ? () => handleOpenPhoto(dest) : undefined}
                  />
                  {dest.gallery && dest.gallery.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleOpenPhoto(dest)}
                      className="absolute bottom-2.5 left-2.5 text-[10px] font-medium text-white bg-black/60 backdrop-blur-xs px-2 py-0.5 rounded-md flex items-center gap-1 hover:bg-black/80 transition-colors"
                    >
                      <Images className="w-3 h-3" />
                      <span>{dest.gallery.length} Photos</span>
                    </button>
                  )}
                  {dest.crowdLevel && (() => {
                    const crowd = getCrowdBadgeStyle(dest.crowdLevel);
                    return (
                      <span
                        className={`absolute top-2.5 right-2.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold border backdrop-blur-md bg-white/90 dark:bg-[#0F172A]/90 ${crowd.textClass} ${crowd.borderClass}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${crowd.dotClass}`} />
                        {crowd.label}
                      </span>
                    );
                  })()}
                </div>

                <div className="p-4 sm:p-5 space-y-3 flex-1 flex flex-col justify-between min-w-0">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="text-base sm:text-lg font-semibold text-[#222222] dark:text-neutral-100 truncate">
                          {dest.name}
                        </h2>
                        <p className="text-xs text-[#5C636A] dark:text-neutral-400 flex items-center gap-1 mt-0.5 truncate">
                          <MapPin className="w-3.5 h-3.5 text-[#176B58] dark:text-emerald-400 shrink-0" />
                          <span className="truncate">
                            {dest.location}
                            {typeof dest.distanceKm === 'number' && dest.distanceKm > 0
                              ? ` · ${dest.distanceKm.toFixed(1)} km`
                              : ''}
                          </span>
                        </p>
                      </div>
                    </div>

                    {dest.localTip && (
                      <p className="text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50/80 dark:bg-amber-950/25 border border-amber-200/60 dark:border-amber-800/40 rounded-lg px-2 py-1.5 flex items-start gap-1.5">
                        <Lightbulb className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span className="line-clamp-2">{dest.localTip}</span>
                      </p>
                    )}

                    <p className="text-sm md:text-xs text-[#5C636A] dark:text-neutral-300 leading-relaxed line-clamp-3">
                      {localizedDesc}
                    </p>
                  </div>

                  <div className="space-y-3 pt-3 border-t border-neutral-100 dark:border-neutral-800 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2 text-neutral-600 dark:text-neutral-400">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Calendar className="w-3.5 h-3.5 text-[#176B58] dark:text-emerald-400 shrink-0" />
                        <span className="truncate">{dest.bestTimeToVisit}</span>
                      </div>
                      <div className="flex items-center gap-1.5 font-medium text-neutral-800 dark:text-neutral-200 min-w-0">
                        <DollarSign className="w-3.5 h-3.5 text-[#176B58] dark:text-emerald-400 shrink-0" />
                        <span className="truncate">{dest.estimatedBudget}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {dest.popularActivities.slice(0, 3).map((act) => (
                        <span
                          key={act}
                          className="text-[11px] bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 px-2 py-0.5 rounded-md"
                        >
                          {act}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Card Action Controls */}
                <div className="px-4 sm:px-5 py-3 bg-neutral-50/70 dark:bg-[#0F172A]/70 border-t border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedDest(dest)}
                    className="min-h-[44px] md:min-h-0 text-sm md:text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:text-[#176B58] dark:hover:text-emerald-400 flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Details</span>
                  </button>

                  <Button
                    variant="primary"
                    size="sm"
                    leftIcon={<Sparkles className="w-3.5 h-3.5" />}
                    onClick={() => handlePlanDestination(dest.name, dest.location)}
                  >
                    Plan Trip
                  </Button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Dedicated Hidden Gems Section */}
        {exploreFilter === 'all' && hiddenGemHighlights.length > 0 && (
          <section className="space-y-4 pt-4 border-t border-neutral-200 dark:border-neutral-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-1">
                <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#222222] dark:text-neutral-100 flex items-center gap-2">
                  <Gem className="w-5 h-5 text-[#176B58] dark:text-emerald-400" />
                  <span>Hidden Gems &amp; Low-Crowd Spots</span>
                </h2>
                <p className="text-sm text-[#5C636A] dark:text-neutral-400">
                  Lesser-known escapes within 10 km across Mysore, Goa, Bengaluru, and Coorg.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExploreFilter('hidden')}
                className="min-h-[44px] md:min-h-0 text-xs font-semibold text-[#176B58] dark:text-emerald-400 hover:underline cursor-pointer"
              >
                View all ({hiddenGemHighlights.length})
              </button>
            </div>
            <div className="grid grid-cols-1 min-[410px]:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {hiddenGemHighlights.slice(0, 6).map((gem) => (
                <HiddenGemCard
                  key={gem.mongoId || gem.name}
                  gem={gem}
                  onSave={(g) =>
                    handleSavePlace({
                      name: g.name,
                      city: g.city,
                      location: g.location || g.city,
                      category: g.type || 'Hidden Gem',
                      description: g.description || g.name,
                      bestTimeToVisit: g.bestTimeToVisit,
                      imageUrl: g.imageUrl,
                      isHiddenGem: true,
                      crowdLevel: g.crowdLevel,
                      localTip: g.localTip,
                      distanceKm: g.distanceKm,
                    })
                  }
                  onAddToTrip={(g) =>
                    navigate('/planner', {
                      state: { destination: g.city || g.name, title: `Trip with ${g.name}` },
                    })
                  }
                />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Place Details Modal with Hidden Gems within 10 km */}
      {selectedDest && createPortal(
        <div
          className="fixed inset-0 z-[70] flex items-end md:items-center justify-center bg-black/70 backdrop-blur-xs p-0 md:p-4"
          onClick={() => setSelectedDest(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`${selectedDest.name} details`}
        >
          <div
            className="w-full md:max-w-2xl max-h-[90dvh] flex flex-col rounded-t-3xl md:rounded-2xl bg-white dark:bg-[#0F172A] border border-neutral-200 dark:border-neutral-800 shadow-2xl overflow-hidden text-[#222222] dark:text-neutral-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative h-52 sm:h-60 bg-neutral-900 shrink-0">
              <SafeImage
                src={selectedDest.imageUrl}
                alt={selectedDest.name}
                location={selectedDest.location}
                aspectRatioClass="h-full w-full"
                category={selectedDest.category}
                badge={selectedDest.badge}
                onPreview={
                  selectedDest.imageUrl ? () => handleOpenPhoto(selectedDest) : undefined
                }
              />
              <button
                type="button"
                onClick={() => setSelectedDest(null)}
                aria-label="Close place details"
                className="absolute top-3 right-3 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-black/60 hover:bg-black/80 text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-xl sm:text-2xl font-bold">{selectedDest.name}</h2>
                  <p className="text-xs text-[#5C636A] dark:text-neutral-400 flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-[#176B58] dark:text-emerald-400" />
                    <span>{selectedDest.location}</span>
                  </p>
                </div>
                {selectedDest.crowdLevel && (() => {
                  const crowd = getCrowdBadgeStyle(selectedDest.crowdLevel);
                  return (
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${crowd.bgClass} ${crowd.textClass} ${crowd.borderClass}`}
                    >
                      <span className={`w-2 h-2 rounded-full ${crowd.dotClass}`} />
                      {crowd.label}
                    </span>
                  );
                })()}
              </div>

              <p className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
                {selectedDest.description}
              </p>

              <div className="grid grid-cols-2 gap-3 text-xs border-y border-neutral-200 dark:border-neutral-800 py-3">
                <div>
                  <span className="text-neutral-500 dark:text-neutral-400 block">Best Time</span>
                  <strong className="text-neutral-900 dark:text-white">{selectedDest.bestTimeToVisit}</strong>
                </div>
                <div>
                  <span className="text-neutral-500 dark:text-neutral-400 block">Estimated Budget</span>
                  <strong className="text-neutral-900 dark:text-white">{selectedDest.estimatedBudget}</strong>
                </div>
              </div>

              {selectedDest.localTip && (
                <div className="flex items-start gap-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/40 p-3 text-xs text-amber-900 dark:text-amber-200">
                  <Lightbulb className="w-4 h-4 shrink-0 mt-0.5" />
                  <span><strong>Local Tip:</strong> {selectedDest.localTip}</span>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<Bookmark className="w-3.5 h-3.5" />}
                  onClick={() =>
                    void handleSavePlace({
                      name: selectedDest.name,
                      location: selectedDest.location,
                      category: selectedDest.category,
                      description: selectedDest.description,
                      bestTimeToVisit: selectedDest.bestTimeToVisit,
                      imageUrl: selectedDest.imageUrl,
                      isHiddenGem: selectedDest.isHiddenGem,
                      crowdLevel: selectedDest.crowdLevel,
                      localTip: selectedDest.localTip,
                      distanceKm: selectedDest.distanceKm,
                    })
                  }
                >
                  Save Place
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Sparkles className="w-3.5 h-3.5" />}
                  onClick={() => {
                    const dest = selectedDest;
                    setSelectedDest(null);
                    handlePlanDestination(dest.name, dest.location);
                  }}
                >
                  Plan Trip Here
                </Button>
              </div>

              <HiddenGemsSection
                cityOrPlace={selectedDest.location || selectedDest.name}
                excludePlaceName={selectedDest.name}
                compact
                onNotice={(msg) => setToast(msg)}
              />
            </div>
          </div>
        </div>,
        document.body,
      )}

      <PhotoToPlaceModal
        open={photoModalOpen}
        onClose={() => setPhotoModalOpen(false)}
      />

      {/* Lightbox Modal */}
      <ImagePreviewModal
        image={previewImage}
        onClose={() => setPreviewImage(null)}
      />
    </div>
  );
}
