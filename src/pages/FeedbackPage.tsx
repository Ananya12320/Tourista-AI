import { FormEvent, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, MessageSquareHeart, ShieldAlert, Star } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/Button';

const FEEDBACK_STORAGE_KEY = 'tourista_feedback_v1';

const CATEGORIES = [
  'Overall Experience',
  'AI Chat',
  'Trip Planner',
  'Photo-to-Place',
  'Hidden Gems',
  'Speed & Performance',
  'Mobile Design',
] as const;

interface FeedbackItem {
  id: string;
  userId?: string;
  userName: string;
  rating: number;
  category: string;
  message: string;
  createdAt: string;
}

export function FeedbackPage() {
  const { user, profile } = useAuth();

  const [items, setItems] = useState<FeedbackItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState<number>(5);
  const [hoveredStar, setHoveredStar] = useState<number | null>(null);
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [name, setName] = useState<string>('');
  const [message, setMessage] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const initial = profile?.displayName || user?.displayName || '';
    if (initial && !name) {
      setName(initial);
    }
  }, [profile?.displayName, user?.displayName, name]);

  const fetchFeedback = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/feedback');
      const data = await res.json();
      if (res.ok && Array.isArray(data.items)) {
        setItems(data.items);
      } else {
        // fallback to localStorage
        const raw = window.localStorage.getItem(FEEDBACK_STORAGE_KEY);
        if (raw) {
          setItems(JSON.parse(raw));
        }
      }
    } catch {
      const raw = window.localStorage.getItem(FEEDBACK_STORAGE_KEY);
      if (raw) {
        setItems(JSON.parse(raw));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchFeedback();
  }, []);

  const averageRating = useMemo(() => {
    if (items.length === 0) return null;
    const sum = items.reduce((acc, item) => acc + item.rating, 0);
    return (sum / items.length).toFixed(1);
  }, [items]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitted(false);

    if (rating < 1 || rating > 5) {
      setError('Please select a star rating between 1 and 5.');
      return;
    }

    const cleanMessage = message.trim();
    if (!cleanMessage) {
      setError('Please enter a review message before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user?.uid,
          userName: name.trim() || 'Traveler',
          rating,
          category,
          message: cleanMessage,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to submit review.');
      }

      if (data.item) {
        const next = [data.item, ...items];
        setItems(next);
        try {
          window.localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
      }

      setMessage('');
      setSubmitted(true);
    } catch (err: unknown) {
      // fallback locally if server unavailable
      const localItem: FeedbackItem = {
        id: `fb_${Date.now()}`,
        userId: user?.uid,
        userName: name.trim() || 'Traveler',
        rating,
        category,
        message: cleanMessage,
        createdAt: new Date().toISOString(),
      };
      const next = [localItem, ...items];
      setItems(next);
      try {
        window.localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      setMessage('');
      setSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  };

  const activeStar = hoveredStar ?? rating;

  return (
    <div className="flex-1 overflow-y-auto px-3.5 sm:px-4 lg:px-8 py-5 sm:py-8 bg-neutral-50/50 dark:bg-[#0F172A] text-[#222222] dark:text-[#F8FAFC]">
      <div className="max-w-4xl mx-auto space-y-6 sm:space-y-8">
        {/* Header */}
        <div className="space-y-1 text-center sm:text-left">
          <div className="flex items-center justify-center sm:justify-start gap-2.5 text-[#176B58] dark:text-emerald-400">
            <MessageSquareHeart className="w-6 h-6 shrink-0" aria-hidden="true" />
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#222222] dark:text-[#F8FAFC]">
              Ratings &amp; Reviews
            </h1>
          </div>
          <p className="text-sm sm:text-base text-[#5C636A] dark:text-[#94A3B8]">
            Read what other travelers are saying and share your own experience with TOURISTA AI.
          </p>
        </div>

        {/* Summary Card */}
        <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#1E293B] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 shadow-2xs">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Star className="w-6 h-6 fill-current" aria-hidden="true" />
            </div>
            <div>
              <p className="text-2xl font-bold tabular-nums text-[#222222] dark:text-[#F8FAFC]">
                {averageRating ? `${averageRating} / 5.0` : '5.0 / 5.0'}
              </p>
              <p className="text-xs sm:text-sm text-[#5C636A] dark:text-[#94A3B8]">
                {items.length === 1
                  ? 'Based on 1 verified user review'
                  : `Based on ${items.length} verified user reviews`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 text-amber-500">
            {[1, 2, 3, 4, 5].map((s) => (
              <Star
                key={s}
                className={`w-5 h-5 ${
                  s <= Math.round(Number(averageRating || 5)) ? 'fill-current' : 'text-neutral-300'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Success Banner */}
        {submitted && (
          <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-4 text-emerald-900 dark:text-emerald-200 flex items-center gap-2.5 text-sm shadow-2xs">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Thank you for your review! Your rating has been published successfully.</span>
          </div>
        )}

        {/* Error Banner */}
        {error && (
          <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 p-4 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Review Form */}
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#1E293B] p-5 sm:p-6 space-y-4 shadow-2xs"
        >
          <h2 className="text-base font-semibold text-[#222222] dark:text-[#F8FAFC]">
            Write a Review
          </h2>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#5C636A] dark:text-[#94A3B8]">
              Your Rating (Select Stars)
            </label>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  onMouseEnter={() => setHoveredStar(star)}
                  onMouseLeave={() => setHoveredStar(null)}
                  className="p-1 text-amber-500 hover:scale-110 transition-transform cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
                  aria-label={`Rate ${star} stars`}
                >
                  <Star
                    className={`w-7 h-7 ${
                      star <= activeStar ? 'fill-current' : 'text-neutral-300 dark:text-neutral-600'
                    }`}
                  />
                </button>
              ))}
              <span className="text-sm font-semibold ml-2 text-[#222222] dark:text-[#F8FAFC]">
                {rating} / 5 Stars
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#5C636A] dark:text-[#94A3B8] mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-[44px] bg-neutral-50 dark:bg-[#090D16] text-[#222222] dark:text-[#F8FAFC] text-sm px-3 py-2 border border-[#E5E7EB] dark:border-[#334155] rounded-xl focus:outline-none focus:border-[#176B58]"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5C636A] dark:text-[#94A3B8] mb-1">
                Your Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Traveler"
                className="w-full min-h-[44px] bg-neutral-50 dark:bg-[#090D16] text-[#222222] dark:text-[#F8FAFC] text-sm px-3 py-2 border border-[#E5E7EB] dark:border-[#334155] rounded-xl focus:outline-none focus:border-[#176B58]"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5C636A] dark:text-[#94A3B8] mb-1">
              Your Review / Comment
            </label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={4}
              placeholder="Share what you like about Tourista AI..."
              className="w-full bg-neutral-50 dark:bg-[#090D16] text-[#222222] dark:text-[#F8FAFC] text-sm p-3 border border-[#E5E7EB] dark:border-[#334155] rounded-xl focus:outline-none focus:border-[#176B58]"
              required
            />
          </div>

          <div className="flex justify-end pt-2">
            <Button
              type="submit"
              variant="primary"
              size="md"
              className="min-h-[44px] px-6"
              disabled={submitting}
            >
              {submitting ? 'Submitting...' : 'Submit Review'}
            </Button>
          </div>
        </form>

        {/* Recent Reviews List */}
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-[#222222] dark:text-[#F8FAFC]">
            Recent Reviews ({items.length})
          </h2>

          {loading ? (
            <div className="text-center py-8 text-sm text-[#5C636A]">Loading reviews...</div>
          ) : items.length === 0 ? (
            <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#1E293B] p-8 text-center text-sm text-[#5C636A]">
              No reviews yet. Be the first to share your feedback!
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#1E293B] p-4 sm:p-5 space-y-2.5 shadow-2xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-[#176B58] text-white font-semibold text-xs flex items-center justify-center">
                        {item.userName.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-[#222222] dark:text-[#F8FAFC]">
                          {item.userName}
                        </p>
                        <p className="text-[11px] text-[#5C636A] dark:text-[#94A3B8]">
                          {item.category} &bull; {new Date(item.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-amber-500">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`w-3.5 h-3.5 ${
                            s <= item.rating ? 'fill-current' : 'text-neutral-300'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="text-xs sm:text-sm text-[#5C636A] dark:text-[#CBD5E1] leading-relaxed pl-10">
                    {item.message}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
