import { useEffect, useState } from 'react';
import goaLocal from '../../assets/images/dest_goa_1798454167408.jpg';
import coorgWaterfallLocal from '../../assets/images/dest_coorg_waterfall_1798551987847.jpg';
import hampiRuinsLocal from '../../assets/images/dest_hampi_ruins_1798551987662.jpg';
import coorgLocal from '../../assets/images/dest_coorg_1798455069229.jpg';
import manaliLocal from '../../assets/images/dest_manali_1798455070661.jpg';
import jaipurLocal from '../../assets/images/dest_jaipur_1798455070334.jpg';

export interface SlideItem {
  id: string;
  title: string;
  region: string;
  url: string;
  fallbackUrl: string;
}

export const HERO_SLIDES: SlideItem[] = [
  {
    id: 'goa',
    title: 'Goa Beach',
    region: 'Arabian Sea Coast',
    url: 'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=1440&q=72',
    fallbackUrl: goaLocal,
  },
  {
    id: 'coorg',
    title: 'Coorg Waterfall & Hills',
    region: 'Western Ghats, Karnataka',
    url: coorgWaterfallLocal,
    fallbackUrl: coorgLocal,
  },
  {
    id: 'hampi',
    title: 'Hampi Ruins',
    region: 'UNESCO Heritage, Karnataka',
    url: hampiRuinsLocal,
    fallbackUrl: jaipurLocal,
  },
  {
    id: 'mysore',
    title: 'Mysore Palace',
    region: 'Royal Heritage, Karnataka',
    url: 'https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=1440&q=72',
    fallbackUrl: jaipurLocal,
  },
  {
    id: 'kerala',
    title: 'Kerala Backwaters',
    region: 'Alleppey Lagoons',
    url: 'https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=1440&q=72',
    fallbackUrl: coorgLocal,
  },
  {
    id: 'himalayas',
    title: 'Himalayan Peaks',
    region: 'Northern India',
    url: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1440&q=72',
    fallbackUrl: manaliLocal,
  },
];

interface BackgroundSlideshowProps {
  showCaption?: boolean;
  overlayStrength?: 'chat' | 'auth';
}

export function BackgroundSlideshow({
  showCaption = true,
  overlayStrength = 'chat',
}: BackgroundSlideshowProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    // Preload compressed Unsplash images in the background so transitions never flicker
    HERO_SLIDES.forEach((slide) => {
      const img = new Image();
      img.decoding = 'async';
      img.onerror = () => {
        setFailedIds((prev) => (prev[slide.id] ? prev : { ...prev, [slide.id]: true }));
      };
      img.src = slide.url;
    });

    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5000);

    return () => clearInterval(timer);
  }, []);

  const activeSlide = HERO_SLIDES[currentIndex];

  return (
    <div
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden bg-[#0B1615]"
      aria-hidden="true"
    >
      {HERO_SLIDES.map((slide, index) => {
        const isActive = index === currentIndex;
        const src = failedIds[slide.id] ? slide.fallbackUrl : slide.url;

        return (
          <div
            key={slide.id}
            className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
              isActive ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <img
              key={`${slide.id}-${isActive ? 'active' : 'idle'}`}
              src={src}
              alt=""
              loading={index === 0 ? 'eager' : 'lazy'}
              decoding="async"
              onError={() => {
                if (!failedIds[slide.id]) {
                  setFailedIds((prev) => ({ ...prev, [slide.id]: true }));
                }
              }}
              className={`w-full h-full object-cover ${
                isActive ? 'animate-kenburns' : 'scale-100'
              }`}
            />
          </div>
        );
      })}

      {/* Dark gradient scrim for crisp foreground legibility across light & dark modes */}
      <div
        className={
          overlayStrength === 'auth'
            ? 'absolute inset-0 bg-gradient-to-br from-[#071513]/80 via-[#0F172A]/62 to-[#071513]/82'
            : 'absolute inset-0 bg-gradient-to-b from-[#071513]/68 via-[#0F172A]/55 to-[#071513]/78 dark:from-[#060D16]/82 dark:via-[#0B1424]/74 dark:to-[#060D16]/88'
        }
      />

      {showCaption && (
        <div className="hidden sm:flex items-center gap-2 fixed bottom-4 right-5 z-10 text-[11px] text-white/80 bg-black/35 backdrop-blur-md px-3 py-1 rounded-full border border-white/15">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          <span className="font-medium tracking-wide">{activeSlide.title}</span>
          <span className="text-white/50">·</span>
          <span className="text-white/70">{activeSlide.region}</span>
        </div>
      )}
    </div>
  );
}
