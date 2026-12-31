import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  ChevronUp,
  FileQuestion,
  HelpCircle,
  LifeBuoy,
  Mail,
  MessageSquare,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';

interface FAQItem {
  id: string;
  question: string;
  answer: string;
  category: string;
}

const FAQ_LIST: FAQItem[] = [
  {
    id: 'faq_1',
    question: 'How do I start planning a trip with AI Chat?',
    answer:
      'Simply type your destination and travel days into the chat (e.g. "Plan a 3-day trip to Mysore with family"). Tourista AI will query our RAG database for verified local attractions and generate a structured day-by-day itinerary with estimated budgets.',
    category: 'AI Chat',
  },
  {
    id: 'faq_2',
    question: 'How does Photo-to-Place work?',
    answer:
      'Click the camera/photo icon in the chat input or Explore page to upload or capture any landmark photo. Our Gemini Vision backend identifies the exact place, fetches its historical background, timings, entry fee, and nearby food spots.',
    category: 'Features',
  },
  {
    id: 'faq_3',
    question: 'What are Hidden Gems and how are crowd levels determined?',
    answer:
      'Hidden Gems are lesser-known cultural or scenic spots within 10 km of major destinations that are less crowded. We categorize crowd levels into Low, Medium, and High based on seasonal visitor patterns and local insights.',
    category: 'Features',
  },
  {
    id: 'faq_4',
    question: 'How does Weather-Aware Replanning work?',
    answer:
      'When you view your trip itinerary or chat about your schedule, our system checks live weather forecasts. If rain or extreme heat is predicted, it suggests instant indoor alternatives so your plans are never ruined.',
    category: 'Features',
  },
  {
    id: 'faq_5',
    question: 'How do I save places and organize My Trips?',
    answer:
      'Click the bookmark icon on any destination card to save it to your Saved Places. You can organize your custom itineraries and day plans under My Trips for quick access anytime.',
    category: 'Trips',
  },
  {
    id: 'faq_6',
    question: 'How do I sign up or change my profile settings?',
    answer:
      'Use the Sign In / Register button in the sidebar or bottom navigation to create an account with email and password. You can update your display name, preferred currency, and travel style under Profile Settings.',
    category: 'Account',
  },
  {
    id: 'faq_7',
    question: 'What should I do if a database connection error appears?',
    answer:
      'If MongoDB Atlas or Pinecone experiences a momentary connection glitch, wait a few seconds and refresh the page. Your chats and saved trips are safely stored and will reload automatically.',
    category: 'Troubleshooting',
  },
  {
    id: 'faq_8',
    question: 'How do I access the Admin Portal?',
    answer:
      'The Admin Portal is securely restricted to the primary administrator email (anuteli386@gmail.com). Admins can monitor support tickets, moderate user reviews, and sync database catalogs.',
    category: 'Admin',
  },
  {
    id: 'faq_9',
    question: 'Can I use Tourista AI on my mobile phone?',
    answer:
      'Yes! Tourista AI features a fully responsive mobile design with a bottom navigation bar, slide-in drawer menu (☰), touch-friendly 44px buttons, and safe-area padding for all iPhones and Android phones.',
    category: 'Mobile',
  },
  {
    id: 'faq_10',
    question: 'Is my personal data and travel history secure?',
    answer:
      'We use secure Supabase authentication, encrypted sessions, and secure MongoDB storage to ensure your private chats and saved trips remain strictly confidential.',
    category: 'Security',
  },
];

export function SupportPage() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [openFaqId, setOpenFaqId] = useState<string | null>('faq_1');

  const filteredFaqs = FAQ_LIST.filter(
    (faq) =>
      faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
      faq.answer.toLowerCase().includes(searchQuery.toLowerCase()) ||
      faq.category.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  return (
    <div className="flex-1 overflow-y-auto px-3.5 sm:px-4 lg:px-8 py-5 sm:py-8 bg-neutral-50/50 dark:bg-[#0F172A] text-[#222222] dark:text-[#F8FAFC]">
      <div className="max-w-4xl mx-auto space-y-6 sm:space-y-8">
        {/* Header */}
        <div className="space-y-2 text-center sm:text-left">
          <div className="flex items-center justify-center sm:justify-start gap-2.5 text-[#176B58] dark:text-emerald-400">
            <LifeBuoy className="w-6 h-6 shrink-0" aria-hidden="true" />
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#222222] dark:text-[#F8FAFC]">
              Support &amp; Help Center
            </h1>
          </div>
          <p className="text-sm sm:text-base text-[#5C636A] dark:text-[#94A3B8]">
            Find answers to common questions or reach out to our team for assistance.
          </p>
        </div>

        {/* Search Box */}
        <div className="relative">
          <Search className="w-5 h-5 text-[#5C636A] dark:text-[#94A3B8] absolute left-4 top-3.5 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search FAQs (e.g. AI Chat, Photo-to-Place, Weather, Account)..."
            className="w-full min-h-[48px] bg-white dark:bg-[#1E293B] text-[#222222] dark:text-[#F8FAFC] text-base pl-12 pr-4 py-3 border border-[#E5E7EB] dark:border-[#334155] rounded-xl shadow-2xs focus:outline-none focus:border-[#176B58]"
          />
        </div>

        {/* Still Need Help Banner */}
        <div className="rounded-2xl bg-gradient-to-br from-[#176B58]/10 via-[#176B58]/5 to-transparent border border-[#176B58]/20 p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="space-y-1 text-center sm:text-left">
            <h2 className="text-base font-semibold text-[#222222] dark:text-[#F8FAFC]">
              Still need help or found a bug?
            </h2>
            <p className="text-xs sm:text-sm text-[#5C636A] dark:text-[#94A3B8]">
              Send us a ticket and our support team will get back to you within 24 hours.
            </p>
          </div>
          <Button
            variant="primary"
            size="md"
            className="min-h-[44px] shrink-0"
            onClick={() => navigate('/contact')}
            leftIcon={<Mail className="w-4 h-4" />}
          >
            Contact Support
          </Button>
        </div>

        {/* FAQ Accordion */}
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-[#222222] dark:text-[#F8FAFC]">
            Frequently Asked Questions ({filteredFaqs.length})
          </h2>

          {filteredFaqs.length === 0 ? (
            <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#1E293B] p-8 text-center space-y-2">
              <FileQuestion className="w-8 h-8 mx-auto text-[#5C636A] dark:text-[#94A3B8]" />
              <p className="text-sm font-medium">No matching questions found.</p>
              <p className="text-xs text-[#5C636A] dark:text-[#94A3B8]">
                Try searching for another keyword or contact us directly.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredFaqs.map((faq) => {
                const isOpen = openFaqId === faq.id;
                return (
                  <div
                    key={faq.id}
                    className="rounded-xl border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#1E293B] overflow-hidden shadow-2xs transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                      className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left font-medium text-sm sm:text-base text-[#222222] dark:text-[#F8FAFC] min-h-[44px] cursor-pointer hover:bg-neutral-50 dark:hover:bg-[#334155]/40"
                    >
                      <span className="flex items-center gap-2.5">
                        <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-[#176B58]/10 text-[#176B58] dark:text-emerald-400">
                          {faq.category}
                        </span>
                        <span>{faq.question}</span>
                      </span>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 shrink-0 text-[#5C636A]" />
                      ) : (
                        <ChevronDown className="w-4 h-4 shrink-0 text-[#5C636A]" />
                      )}
                    </button>
                    {isOpen && (
                      <div className="px-4 sm:px-5 pb-4 pt-1 text-xs sm:text-sm text-[#5C636A] dark:text-[#94A3B8] leading-relaxed border-t border-[#E5E7EB]/50 dark:border-[#334155]/50">
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* App Version & Troubleshooting Tips */}
        <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#1E293B] p-5 sm:p-6 space-y-4 shadow-2xs">
          <div className="flex items-center gap-2 text-[#176B58] dark:text-emerald-400">
            <Wrench className="w-5 h-5 shrink-0" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#222222] dark:text-[#F8FAFC]">
              Quick Troubleshooting Tips &amp; App Info
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm text-[#5C636A] dark:text-[#94A3B8]">
            <div className="space-y-1.5 p-3.5 rounded-xl bg-neutral-50 dark:bg-[#090D16]/50 border border-[#E5E7EB] dark:border-[#334155]">
              <p className="font-semibold text-[#222222] dark:text-[#F8FAFC]">Clearing Cache</p>
              <p>If UI elements appear outdated, perform a hard reload (Ctrl+Shift+R or Cmd+Shift+R).</p>
            </div>
            <div className="space-y-1.5 p-3.5 rounded-xl bg-neutral-50 dark:bg-[#090D16]/50 border border-[#E5E7EB] dark:border-[#334155]">
              <p className="font-semibold text-[#222222] dark:text-[#F8FAFC]">App Version</p>
              <p>TOURISTA AI v2.4.0 Pro (Build 2026.12.31, MongoDB + Pinecone + Gemini 2.5 Flash).</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
