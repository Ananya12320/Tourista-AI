import {
  ArrowDown,
  ArrowRight,
  Bookmark,
  CalendarDays,
  Camera,
  CheckCircle2,
  CloudRain,
  Compass,
  Database,
  Gem,
  Globe,
  MessageSquare,
  Rocket,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Zap,
} from 'lucide-react';
import { BrandMark } from '../components/ui/BrandMark';

const HELP_CARDS = [
  {
    icon: MessageSquare,
    title: 'AI Chat with RAG Database Answers',
    description:
      'Ask naturally and get grounded travel answers backed by our curated database with clear sources.',
  },
  {
    icon: CalendarDays,
    title: 'Day-wise Itinerary Timetable with Budget',
    description:
      'Get organized morning-to-evening schedules paired with realistic daily cost estimates.',
  },
  {
    icon: Camera,
    title: 'Photo-to-Place Identification',
    description:
      'Snap or upload any landmark photo to instantly learn its name, timings, entry fee, and nearby spots.',
  },
  {
    icon: Gem,
    title: 'Hidden Gems with Crowd Level',
    description:
      'Discover quieter, lesser-known places within 10 km with clear Low, Medium, and High crowd badges.',
  },
  {
    icon: CloudRain,
    title: 'Weather-Aware Replanning',
    description:
      'Spot rainy or hot days early and swap outdoor stops for indoor alternatives in one tap.',
  },
  {
    icon: Bookmark,
    title: 'Saved Places and My Trips',
    description:
      'Bookmark favorite spots and keep your personalized trip plans ready whenever you return.',
  },
  {
    icon: Smartphone,
    title: 'Works on Any Mobile Phone',
    description:
      'Fast, thumb-friendly mobile navigation designed for small phones, tablets, and desktops alike.',
  },
];

const ARCH_FLOW = [
  {
    step: 'React Frontend',
    detail: 'The fast, clean screens you tap and chat with on your phone or laptop.',
  },
  {
    step: 'Express Backend',
    detail: 'Our secure middle layer that protects keys and coordinates every request.',
  },
  {
    step: 'Gemini AI',
    detail: 'The brain that writes itineraries, identifies photos, and replans rainy days.',
  },
  {
    step: 'Pinecone Vector Search + MongoDB Atlas',
    detail: 'Finds the best matching places fast and stores your trips, chats, and hidden gems.',
  },
];

const SUPPORTING_TECH = [
  {
    icon: ShieldCheck,
    title: 'Supabase Authentication',
    detail: 'Keeps sign-in, accounts, and sessions safe across devices.',
  },
  {
    icon: Globe,
    title: 'Deployed on Vercel',
    detail: 'Delivers fast, reliable access from anywhere with one shareable link.',
  },
];

const CHECKPOINTS = [
  {
    number: '1',
    title: 'Plan',
    description: 'Clear trip goals, architecture, and user flows designed before building.',
  },
  {
    number: '2',
    title: 'Streaming Chat',
    description: 'Real-time word-by-word answers so you never stare at a frozen screen.',
  },
  {
    number: '3',
    title: 'RAG Knowledge',
    description: 'Retrieves real place facts from our database before Gemini writes a reply.',
  },
  {
    number: '4',
    title: 'Smart JSON Planner',
    description: 'Structured day-by-day schedules, weather alerts, and photo cards you can tap.',
  },
  {
    number: '5',
    title: 'Function Calling to Live Database',
    description: 'Pulls real hidden gems, indoor swaps, food spots, and saved trips on demand.',
  },
];

const FUTURE_SCOPE = [
  {
    title: 'Live Booking',
    description: 'Direct hotel, cab, and attraction ticket booking right inside your itinerary.',
  },
  {
    title: 'Voice Guide in Local Languages',
    description: 'Hands-free audio tour guides in English, Kannada, Hindi, and more regional languages.',
  },
  {
    title: 'Group Trip Collaboration',
    description: 'Plan together with friends and family, vote on spots, and split budgets easily.',
  },
  {
    title: 'Offline Travel Packs',
    description: 'Save maps, timings, and day schedules to access even with weak mountain or highway signal.',
  },
];

export function AboutPage() {
  return (
    <div className="flex-1 overflow-y-auto px-3.5 sm:px-4 lg:px-8 py-5 sm:py-8 bg-neutral-50/50 dark:bg-[#0F172A] text-[#222222] dark:text-[#F8FAFC]">
      <div className="max-w-5xl mx-auto space-y-6 sm:space-y-8">
        {/* Hero */}
        <section className="rounded-2xl border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#1E293B] p-6 sm:p-8 shadow-2xs text-center space-y-3">
          <div className="flex justify-center">
            <BrandMark size="md" showText={false} />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            TOURISTA AI &ndash; Your Personal AI Travel Companion
          </h1>
          <p className="text-sm sm:text-base font-medium text-[#176B58] dark:text-emerald-400">
            Plan smarter trips in minutes, not hours.
          </p>
        </section>

        {/* Why We Built It */}
        <section className="rounded-2xl border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#1E293B] p-5 sm:p-6 space-y-2.5 shadow-2xs">
          <div className="flex items-center gap-2 text-[#176B58] dark:text-emerald-400">
            <Compass className="w-5 h-5 shrink-0" aria-hidden="true" />
            <h2 className="text-lg font-semibold text-[#222222] dark:text-[#F8FAFC]">
              Why We Built It
            </h2>
          </div>
          <p className="text-sm text-[#5C636A] dark:text-[#CBD5E1] leading-relaxed">
            Trip planning is scattered across Google, YouTube, hotel apps, and food apps. Even after hours of searching, travelers still don&apos;t know the best order of places, realistic budget, crowd levels, or weather impact. We built Tourista AI to bring everything together in one simple place.
          </p>
        </section>

        {/* How It Helps Users */}
        <section className="space-y-3.5">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#176B58] dark:text-emerald-400 shrink-0" aria-hidden="true" />
            <h2 className="text-lg sm:text-xl font-semibold">How It Helps Users</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {HELP_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="rounded-2xl border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#1E293B] p-4 sm:p-5 space-y-2 shadow-2xs"
                >
                  <div className="w-9 h-9 rounded-xl bg-[#ECF4F2] dark:bg-[#176B58]/20 text-[#176B58] dark:text-emerald-400 flex items-center justify-center">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <h3 className="text-sm font-semibold">{card.title}</h3>
                  <p className="text-xs sm:text-sm text-[#5C636A] dark:text-[#94A3B8] leading-relaxed">
                    {card.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* How It Works / Our Building */}
        <section className="rounded-2xl border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#1E293B] p-5 sm:p-6 space-y-4 shadow-2xs">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-[#176B58] dark:text-emerald-400 shrink-0" aria-hidden="true" />
            <h2 className="text-lg sm:text-xl font-semibold">How It Works</h2>
          </div>

          <div className="flex flex-col md:flex-row items-stretch gap-2.5">
            {ARCH_FLOW.map((item, idx) => (
              <div key={item.step} className="flex-1 flex flex-col md:flex-row items-center gap-2.5">
                <div className="w-full h-full rounded-xl border border-[#176B58]/25 bg-[#ECF4F2]/60 dark:bg-[#176B58]/15 p-3.5 text-center space-y-1">
                  <p className="text-xs sm:text-sm font-semibold text-[#176B58] dark:text-emerald-300">
                    {item.step}
                  </p>
                  <p className="text-xs text-[#5C636A] dark:text-[#CBD5E1] leading-snug">
                    {item.detail}
                  </p>
                </div>
                {idx < ARCH_FLOW.length - 1 && (
                  <>
                    <ArrowDown className="w-4 h-4 text-[#176B58] dark:text-emerald-400 shrink-0 md:hidden" aria-hidden="true" />
                    <ArrowRight className="w-4 h-4 text-[#176B58] dark:text-emerald-400 shrink-0 hidden md:block" aria-hidden="true" />
                  </>
                )}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {SUPPORTING_TECH.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3 rounded-xl border border-[#E5E7EB] dark:border-[#334155] bg-neutral-50/70 dark:bg-[#0F172A]/60 p-3.5"
                >
                  <Icon className="w-4 h-4 text-[#176B58] dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{item.title}</p>
                    <p className="text-xs text-[#5C636A] dark:text-[#94A3B8] mt-0.5">
                      {item.detail}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Our 5 Checkpoints */}
        <section className="space-y-3.5">
          <div className="flex items-center gap-2">
            <Zap className="w-5 h-5 text-[#176B58] dark:text-emerald-400 shrink-0" aria-hidden="true" />
            <h2 className="text-lg sm:text-xl font-semibold">Our 5 Checkpoints</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {CHECKPOINTS.map((cp) => (
              <div
                key={cp.number}
                className="rounded-2xl border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#1E293B] p-4 space-y-2 shadow-2xs"
              >
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-[#176B58] text-white text-xs font-bold flex items-center justify-center shrink-0">
                    {cp.number}
                  </span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true" />
                </div>
                <h3 className="text-sm font-semibold">{cp.title}</h3>
                <p className="text-xs text-[#5C636A] dark:text-[#94A3B8] leading-relaxed">
                  {cp.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Future Scope */}
        <section className="rounded-2xl border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#1E293B] p-5 sm:p-6 space-y-3.5 shadow-2xs">
          <div className="flex items-center gap-2">
            <Rocket className="w-5 h-5 text-[#176B58] dark:text-emerald-400 shrink-0" aria-hidden="true" />
            <h2 className="text-lg sm:text-xl font-semibold">Future Scope</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {FUTURE_SCOPE.map((item) => (
              <div
                key={item.title}
                className="rounded-xl border border-[#E5E7EB] dark:border-[#334155] bg-neutral-50/70 dark:bg-[#0F172A]/60 p-3.5 space-y-1"
              >
                <h3 className="text-sm font-semibold">{item.title}</h3>
                <p className="text-xs text-[#5C636A] dark:text-[#94A3B8] leading-relaxed">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
