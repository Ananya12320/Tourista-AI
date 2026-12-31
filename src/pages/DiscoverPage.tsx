import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  Compass,
  DollarSign,
  Eye,
  Images,
  MapPin,
  Sparkles,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Input';
import { SafeImage } from '../components/ui/SafeImage';
import { ImagePreviewData, ImagePreviewModal } from '../components/ui/ImagePreviewModal';
import { CatalogDestination, TRAVEL_CATALOG } from '../data/travelCatalog';
import { useLanguage } from '../contexts/LanguageContext';

const CATEGORIES = [
  'All',
  'Beaches',
  'Hill Stations & Waterfalls',
  'Mountains & Snow',
  'Historical Places & Palaces',
  'Temples & Cultural',
  'Coastal & Scenic',
] as const;

export function DiscoverPage() {
  const navigate = useNavigate();
  const { language, t } = useLanguage();

  const [search, setSearch] = useState('');
  const [selectedRegion, setSelectedRegion] = useState<string>('All');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [previewImage, setPreviewImage] = useState<ImagePreviewData | null>(null);

  const filtered = useMemo(() => {
    return TRAVEL_CATALOG.filter((d) => {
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

      return matchQuery && matchRegion && matchCategory;
    });
  }, [search, selectedRegion, selectedCategory]);

  const handlePlanDestination = (name: string, location: string) => {
    navigate('/', {
      state: {
        initialPrompt: `Design a comprehensive 5-day travel itinerary and budget estimate for ${name}, ${location}, focusing on scenic highlights and practical day-by-day pacing.`,
      },
    });
  };

  const handleOpenPhoto = (dest: CatalogDestination) => {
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
    <div className="flex-1 overflow-y-auto px-4 lg:px-8 py-8 bg-neutral-50/50 dark:bg-[#0F172A] text-[#222222] dark:text-neutral-100 transition-colors">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#ECF4F2] dark:bg-[#176B58]/20 text-[#176B58] dark:text-emerald-400 mb-2">
              <Compass className="w-3.5 h-3.5" />
              <span>{t('photoGallery') || 'High-Resolution Travel Gallery'}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#222222] dark:text-neutral-100">
              {t('explore') || 'Destination Discovery'}
            </h1>
            <p className="mt-1 text-sm text-[#5C636A] dark:text-neutral-400">
              Browse world-class destinations featuring verified photography across beaches, hill stations, waterfalls, and royal heritage.
            </p>
          </div>
        </div>

        {/* Category Filter Chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`text-xs px-3.5 py-1.5 rounded-full whitespace-nowrap transition-all duration-150 font-medium ${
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

        {/* Destination Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((dest) => {
            const localizedDesc =
              language === 'kn' && dest.descriptionKn
                ? dest.descriptionKn
                : language === 'hi' && dest.descriptionHi
                  ? dest.descriptionHi
                  : dest.description;

            return (
              <div
                key={dest.id}
                className="flex flex-col justify-between border border-neutral-200 dark:border-neutral-800 rounded-2xl bg-white dark:bg-[#1E293B] overflow-hidden hover:border-[#176B58]/50 dark:hover:border-emerald-500/50 shadow-xs hover:shadow-md transition-all duration-200"
              >
                {/* Visual Photography */}
                <div className="relative">
                  <SafeImage
                    src={dest.imageUrl}
                    alt={dest.name}
                    aspectRatioClass="aspect-[16/10]"
                    category={dest.category}
                    badge={dest.badge}
                    onPreview={() => handleOpenPhoto(dest)}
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
                </div>

                <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="text-lg font-semibold text-[#222222] dark:text-neutral-100">
                          {dest.name}
                        </h2>
                        <p className="text-xs text-[#5C636A] dark:text-neutral-400 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3.5 h-3.5 text-[#176B58] dark:text-emerald-400 shrink-0" />
                          <span>{dest.location}</span>
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-[#5C636A] dark:text-neutral-300 leading-relaxed line-clamp-3">
                      {localizedDesc}
                    </p>
                  </div>

                  <div className="space-y-3 pt-3 border-t border-neutral-100 dark:border-neutral-800 text-xs">
                    <div className="grid grid-cols-2 gap-2 text-neutral-600 dark:text-neutral-400">
                      <div className="flex items-center gap-1.5 truncate">
                        <Calendar className="w-3.5 h-3.5 text-[#176B58] dark:text-emerald-400 shrink-0" />
                        <span className="truncate">{dest.bestTimeToVisit}</span>
                      </div>
                      <div className="flex items-center gap-1.5 font-medium text-neutral-800 dark:text-neutral-200 truncate">
                        <DollarSign className="w-3.5 h-3.5 text-[#176B58] dark:text-emerald-400 shrink-0" />
                        <span className="truncate">{dest.estimatedBudget}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {dest.popularActivities.slice(0, 3).map((act) => (
                        <span
                          key={act}
                          className="text-[10px] bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 px-2 py-0.5 rounded-md"
                        >
                          {act}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Card Action Controls */}
                <div className="px-5 py-3 bg-neutral-50/70 dark:bg-[#0F172A]/70 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => handleOpenPhoto(dest)}
                    className="text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:text-[#176B58] dark:hover:text-emerald-400 flex items-center gap-1 transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View Photo</span>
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
      </div>

      {/* Lightbox Modal */}
      <ImagePreviewModal
        image={previewImage}
        onClose={() => setPreviewImage(null)}
      />
    </div>
  );
}
