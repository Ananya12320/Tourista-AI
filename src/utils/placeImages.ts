import coorgImg from '../assets/images/dest_coorg_1798455069229.jpg';
import coorgWaterfallImg from '../assets/images/dest_coorg_waterfall_1798551987847.jpg';
import goaImg from '../assets/images/dest_goa_1798454167408.jpg';
import hampiImg from '../assets/images/dest_hampi_ruins_1798551987662.jpg';
import jaipurImg from '../assets/images/dest_jaipur_1798455070334.jpg';
import kyotoImg from '../assets/images/dest_kyoto_1798454167062.jpg';
import manaliImg from '../assets/images/dest_manali_1798455070661.jpg';
import amalfiImg from '../assets/images/dest_amalfi_1798454164466.jpg';
import {
  FallbackImageCategory,
  getFallbackImageCategory,
} from './nearbyPlaces';

// Guaranteed-loading bundled local images per category (zero network dependency on failure)
export const LOCAL_FALLBACK_IMAGES: Record<FallbackImageCategory, string> = {
  waterfall: coorgWaterfallImg,
  temple: hampiImg,
  beach: goaImg,
  heritage: jaipurImg,
  mountain: manaliImg,
  food: kyotoImg,
  city: coorgImg,
};

// Curated reliable Unsplash travel/food photos (paired with local fallback on error)
const CURATED_CATEGORY_URLS: Record<FallbackImageCategory, string[]> = {
  waterfall: [
    'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=900&q=75',
    'https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=900&q=75',
    'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=75',
    coorgWaterfallImg,
  ],
  temple: [
    'https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=900&q=75',
    'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?auto=format&fit=crop&w=900&q=75',
    hampiImg,
  ],
  beach: [
    'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=900&q=75',
    'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=75',
    goaImg,
    amalfiImg,
  ],
  heritage: [
    'https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=900&q=75',
    'https://images.unsplash.com/photo-1599661046289-e31897846e41?auto=format&fit=crop&w=900&q=75',
    jaipurImg,
    hampiImg,
  ],
  mountain: [
    'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=900&q=75',
    'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=900&q=75',
    manaliImg,
    coorgImg,
  ],
  food: [
    'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=900&q=75',
    'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=75',
    'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=900&q=75',
    'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=900&q=75',
  ],
  city: [
    'https://images.unsplash.com/photo-1593693397690-362cb9666fc2?auto=format&fit=crop&w=900&q=75',
    coorgImg,
    jaipurImg,
    kyotoImg,
  ],
};

export function resolvePlaceImageSources(
  hint: string,
  primaryUrl?: string,
  variantIndex = 0,
): { primary: string; fallback: string } {
  const category = getFallbackImageCategory(hint);
  const localFallback = LOCAL_FALLBACK_IMAGES[category] || coorgImg;
  const curatedList = CURATED_CATEGORY_URLS[category] || [localFallback];
  const curated = curatedList[Math.abs(variantIndex) % curatedList.length] || localFallback;

  // Prefer curated verified Unsplash photo over unverified AI-hallucinated URLs to prevent 404s
  const cleanPrimary = primaryUrl && primaryUrl.startsWith('https://images.unsplash.com/')
    ? primaryUrl
    : curated;

  return {
    primary: cleanPrimary,
    fallback: localFallback,
  };
}
