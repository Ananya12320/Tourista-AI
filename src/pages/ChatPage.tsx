import { KeyboardEvent, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowUp,
  Camera,
  Check,
  Copy,
  Compass,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Share2,
  Square,
  ThumbsDown,
  ThumbsUp,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { TOKENS } from '../config/tokens';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { streamChatMessage } from '../services/aiService';
import {
  appendChatTurn,
  createConversation,
  listConversationMessages,
  savePlace,
} from '../services/mongoService';
import { BrandMark } from '../components/ui/BrandMark';
import { Button } from '../components/ui/Button';
import { ErrorBanner } from '../components/ui/ErrorState';
import { PageLoader } from '../components/ui/LoadingState';
import { matchDestinationsFromText } from '../data/travelCatalog';
import { DestinationCardComponent } from '../components/chat/DestinationCardComponent';
import { NearbyPlacesErrorBoundary } from '../components/places/NearbyPlacesErrorBoundary';
import { NearbyPlacesView } from '../components/places/NearbyPlacesView';
import { PhotoToPlaceModal } from '../components/places/PhotoToPlaceModal';
import { UniversalPlaceCard } from '../components/places/UniversalPlaceCard';
import { fetchNearbyPlaces } from '../services/placesService';
import {
  NearbyPlacesResult,
  extractPlaceSearchQuery,
} from '../utils/nearbyPlaces';
import { KNOWN_LANDMARK_IMAGES, toCardThumbnailUrl } from '../utils/placeImages';
import goaLocal from '../assets/images/dest_goa_1798454167408.jpg';
import coorgWaterfallLocal from '../assets/images/dest_coorg_waterfall_1798551987847.jpg';
import hampiRuinsLocal from '../assets/images/dest_hampi_ruins_1798551987662.jpg';
import coorgLocal from '../assets/images/dest_coorg_1798455069229.jpg';

interface LocalMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  streaming?: boolean;
  statusText?: string;
  cached?: boolean;
  liked?: boolean;
  disliked?: boolean;
  nearbyData?: NearbyPlacesResult;
  nearbyLoading?: boolean;
  nearbyError?: string;
  nearbyQuery?: string;
  placeName?: string | null;
}

const SUGGESTION_CHIPS = [
  'Plan a 3-day trip to Mysore',
  'Places near Gokak',
  'Best beaches in Goa',
  'Weekend trip to Coorg',
  '3-day Hampi heritage trip',
];

const STARTER_PROMPTS = [
  {
    title: 'Goa Beach Sunset',
    prompt: 'Show me beautiful places in Goa with popular beaches, old heritage churches, and sunset spots.',
    imageUrl: goaLocal,
    fallbackUrl: goaLocal,
    badge: 'Beaches & Shacks',
  },
  {
    title: 'Coorg Coffee Hills',
    prompt: 'Tell me about Coorg, including its natural scenery, coffee plantations, and popular waterfalls.',
    imageUrl: coorgWaterfallLocal,
    fallbackUrl: coorgLocal,
    badge: 'Hill Station',
  },
  {
    title: 'Hampi Ancient Ruins',
    prompt: 'Design a 3-day cultural heritage itinerary for exploring the majestic stone temples and ruins of Hampi.',
    imageUrl: hampiRuinsLocal,
    fallbackUrl: hampiRuinsLocal,
    badge: 'UNESCO Heritage',
  },
  {
    title: 'Mysore Royal Palace',
    prompt: 'What are the top highlights, royal palaces, and local food spots to visit in Mysore?',
    imageUrl:
      toCardThumbnailUrl(KNOWN_LANDMARK_IMAGES['mysore palace']) ||
      KNOWN_LANDMARK_IMAGES['mysore palace'],
    fallbackUrl: KNOWN_LANDMARK_IMAGES['mysore palace'],
    badge: 'Palaces & Culture',
  },
];

function getGreetingFirstName(
  displayName?: string | null,
  email?: string | null,
): string {
  const rawName = (displayName || '').trim();
  const withoutDomain = rawName.includes('@')
    ? rawName.split('@')[0].trim()
    : rawName;
  const source = withoutDomain || (email || '').split('@')[0]?.trim() || '';
  if (!source || source.toLowerCase() === 'traveler') return 'Traveller';
  const firstToken = source.split(/[\s._-]+/).find(Boolean) || '';
  const clean = firstToken.trim();
  if (!clean) return 'Traveller';
  return clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase();
}

function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#222222] dark:text-[#F8FAFC]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function FormattedProse({ content }: { content: string }) {
  const lines = content.split('\n');
  return (
    <div className="space-y-2 text-[15px] leading-[1.65] text-[#222222] dark:text-[#F8FAFC]">
      {lines.map((line, index) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={index} className="h-1" />;
        }
        if (trimmed.startsWith('### ')) {
          return (
            <h4
              key={index}
              className="text-sm font-semibold text-[#176B58] dark:text-emerald-400 pt-2"
            >
              {renderInlineBold(trimmed.slice(4))}
            </h4>
          );
        }
        if (trimmed.startsWith('## ') || trimmed.startsWith('# ')) {
          const text = trimmed.replace(/^#+\s+/, '');
          return (
            <h3
              key={index}
              className="text-base font-semibold text-[#222222] dark:text-[#F8FAFC] pt-2"
            >
              {renderInlineBold(text)}
            </h3>
          );
        }
        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          return (
            <div key={index} className="flex items-start gap-2.5 pl-1">
              <span
                className="w-1.5 h-1.5 rounded-full bg-[#176B58] dark:bg-emerald-400 mt-2.5 shrink-0"
                aria-hidden="true"
              />
              <span>{renderInlineBold(trimmed.slice(2))}</span>
            </div>
          );
        }
        return <p key={index}>{renderInlineBold(line)}</p>;
      })}
    </div>
  );
}

export function ChatPage() {
  const { conversationId } = useParams<{ conversationId?: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, authReady, profile, refreshConversations } = useAuth();
  const { language, t } = useLanguage();

  const [messages, setMessages] = useState<LocalMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeConvId, setActiveConvId] = useState<string | undefined>(conversationId);
  const [isListening, setIsListening] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [micToast, setMicToast] = useState<{
    message: string;
    canRetry: boolean;
  } | null>(null);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const prefillSentRef = useRef<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<any>(null);
  const micBaseInputRef = useRef<string>('');

  const resetKey = (location.state as { resetChat?: number } | null)?.resetChat;

  useEffect(() => {
    setActiveConvId(conversationId);
    setError(null);

    if (!conversationId) {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      setSending(false);
      setMessages([]);
      setLoadingHistory(false);
      if (resetKey) {
        prefillSentRef.current = null;
      }
      return;
    }

    if (!authReady) return;
    if (!user) {
      setMessages([]);
      setLoadingHistory(false);
      return;
    }

    let cancelled = false;
    setLoadingHistory(true);
    listConversationMessages(user.uid, conversationId)
      .then((loaded) => {
        if (!cancelled) {
          setMessages(
            loaded.map((m) => ({
              id: m.id,
              role: m.role,
              content: m.content,
            })),
          );
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load conversation messages.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingHistory(false);
      });

    return () => {
      cancelled = true;
    };
  }, [conversationId, resetKey, authReady, user]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const submitMessage = async (
    rawText: string,
    isRegeneration = false,
    forceTextOnly = false,
  ) => {
    const trimmed = rawText.trim();
    if (!trimmed || sending) return;
    if (trimmed.length > TOKENS.limits.messageMax) {
      setError(
        `Please keep your message under ${TOKENS.limits.messageMax} characters.`,
      );
      return;
    }

    setError(null);
    setSending(true);
    if (!isRegeneration) {
      setInput('');
    }

    const tempUserMsg: LocalMessage = {
      id: `local_u_${Date.now()}`,
      role: 'user',
      content: trimmed,
    };

    const tempAssistantId = `local_a_${Date.now() + 1}`;
    const placeholderAssistant: LocalMessage = {
      id: tempAssistantId,
      role: 'assistant',
      content: '',
      streaming: true,
      statusText: 'Searching places...',
    };

    const priorHistory = isRegeneration
      ? messages.slice(0, -1).map((m) => ({ role: m.role, content: m.content }))
      : messages.map((m) => ({ role: m.role, content: m.content }));

    // Show user message + instant typing animation & skeleton card immediately
    setMessages((prev) => {
      if (isRegeneration) {
        return [...prev.slice(0, -1), placeholderAssistant];
      }
      return [...prev, tempUserMsg, placeholderAssistant];
    });

    let targetConvId = activeConvId;
    let convSavePromise: Promise<string | undefined> = Promise.resolve(targetConvId);

    // Persist user message in background so AI streaming starts immediately without waiting
    if (user && !isRegeneration) {
      convSavePromise = (async () => {
        try {
          if (!targetConvId) {
            const title =
              trimmed.length > 64 ? `${trimmed.slice(0, 61)}...` : trimmed;
            const created = await createConversation(user.uid, title);
            targetConvId = created.id;
            setActiveConvId(created.id);
          }
          await appendChatTurn(
            user.uid,
            targetConvId,
            'user',
            trimmed,
            priorHistory.length + 1,
          );
          return targetConvId;
        } catch {
          return targetConvId;
        }
      })();
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    // Detect place-name searches (e.g., "Gokak", "Goa", "Belagavi") and render rich Nearby Places page
    const placeQuery =
      !isRegeneration && !forceTextOnly ? extractPlaceSearchQuery(trimmed) : null;

    if (placeQuery) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === tempAssistantId
            ? { ...m, nearbyLoading: true, nearbyQuery: placeQuery, streaming: false }
            : m,
        ),
      );

      try {
        const placeResult = await fetchNearbyPlaces(placeQuery, {
          language,
          signal: controller.signal,
        });

        if (controller.signal.aborted) {
          setMessages((prev) => prev.filter((m) => m.id !== tempAssistantId));
          setSending(false);
          abortControllerRef.current = null;
          return;
        }

        if (placeResult.found && placeResult.data) {
          const foundData = placeResult.data;
          const summaryText = `Explore ${foundData.mainPlace.name}${foundData.mainPlace.region ? `, ${foundData.mainPlace.region}` : ''}: ${foundData.mainPlace.description} (${foundData.nearbyPlaces.length} nearby places & ${foundData.restaurants.length} food spots found).`;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempAssistantId
                ? {
                    ...m,
                    content: summaryText,
                    nearbyData: foundData,
                    nearbyLoading: false,
                    nearbyError: undefined,
                    streaming: false,
                  }
                : m,
            ),
          );

          const resolvedConvId = await convSavePromise;
          if (user && resolvedConvId) {
            void appendChatTurn(
              user.uid,
              resolvedConvId,
              'assistant',
              summaryText,
              priorHistory.length + 2,
            )
              .then(() => refreshConversations())
              .catch(() => {});
          }

          setSending(false);
          abortControllerRef.current = null;
          return;
        }

        if (placeResult.retryable && placeResult.error) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === tempAssistantId
                ? {
                    ...m,
                    nearbyLoading: false,
                    nearbyError: placeResult.error,
                    nearbyQuery: placeQuery,
                    streaming: false,
                  }
                : m,
            ),
          );
          setSending(false);
          abortControllerRef.current = null;
          return;
        }

        // Not found as a structured place — silently fall back to normal AI text streaming answer
        setMessages((prev) =>
          prev.map((m) =>
            m.id === tempAssistantId
              ? { ...m, nearbyLoading: false, streaming: true }
              : m,
          ),
        );
      } catch {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === tempAssistantId
              ? { ...m, nearbyLoading: false, streaming: true }
              : m,
          ),
        );
      }
    }

    try {
      const result = await streamChatMessage(
        {
          message: trimmed,
          history: priorHistory,
          language,
          preferences: {
            currency: profile?.preferredCurrency ?? 'INR',
            ...(profile?.travelStyle ? { travelStyle: profile.travelStyle } : {}),
            ...(profile?.homeAirport ? { homeAirport: profile.homeAirport } : {}),
          },
        },
        {
          signal: controller.signal,
          onStatus: (statusText) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === tempAssistantId ? { ...m, statusText } : m,
              ),
            );
          },
          onMeta: (meta) => {
            if (meta.cached) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === tempAssistantId ? { ...m, cached: true } : m,
                ),
              );
            }
          },
          onPlace: (detectedPlace) => {
            if (detectedPlace) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === tempAssistantId
                    ? { ...m, placeName: detectedPlace }
                    : m,
                ),
              );
            }
          },
          onDelta: (_chunk, fullText) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === tempAssistantId
                  ? { ...m, content: fullText, streaming: true }
                  : m,
              ),
            );
          },
        },
      );

      setMessages((prev) =>
        prev.map((m) =>
          m.id === tempAssistantId
            ? {
                ...m,
                content: result.reply,
                streaming: false,
                cached: result.cached,
              }
            : m,
        ),
      );

      const resolvedConvId = await convSavePromise;
      if (user && resolvedConvId) {
        void appendChatTurn(
          user.uid,
          resolvedConvId,
          'assistant',
          result.reply,
          priorHistory.length + 2,
        )
          .then(() => refreshConversations())
          .catch(() => {});

        if (!conversationId && resolvedConvId) {
          navigate(`/chat/${resolvedConvId}`, { replace: true });
        }
      }
    } catch (err: unknown) {
      // Remove empty placeholder on error/abort so the UI never looks stuck
      setMessages((prev) =>
        prev.filter((m) => !(m.id === tempAssistantId && !m.content.trim())),
      );
      setMessages((prev) =>
        prev.map((m) =>
          m.id === tempAssistantId ? { ...m, streaming: false } : m,
        ),
      );

      if (err instanceof Error && err.name === 'AbortError') {
        setError('Generation stopped.');
      } else {
        const msg =
          err instanceof Error
            ? err.message
            : 'Could not reach TOURISTA AI. Please try again.';
        setError(msg);
      }
    } finally {
      setSending(false);
      abortControllerRef.current = null;
    }
  };

  const handleStopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setSending(false);
    }
  };

  const handleRegenerate = () => {
    const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user');
    if (lastUserMsg) {
      void submitMessage(lastUserMsg.content, true);
    }
  };

  const handleLike = (id: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, liked: !m.liked, disliked: false } : m)),
    );
  };

  const handleDislike = (id: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, disliked: !m.disliked, liked: false } : m)),
    );
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleShare = async (text: string) => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'TOURISTA AI Travel Plan',
          text,
        });
      } catch {
        // User cancelled share
      }
    } else {
      await handleCopy('share', text);
    }
  };

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop?.();
      } catch {
        // Ignore cleanup stop errors
      }
      recognitionRef.current = null;
    };
  }, []);

  const stopSpeechRecognition = () => {
    try {
      recognitionRef.current?.stop?.();
    } catch {
      // Ignore stop errors
    }
    recognitionRef.current = null;
    setIsListening(false);
  };

  const startActualSpeechRecognition = () => {
    const SpeechRecognitionAPI =
      (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any })
        .SpeechRecognition ||
      (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any })
        .webkitSpeechRecognition;

    if (!SpeechRecognitionAPI) {
      setMicToast({
        message: 'Voice not supported, please type.',
        canRetry: false,
      });
      return;
    }

    try {
      const recognition = new SpeechRecognitionAPI();
      recognitionRef.current = recognition;
      micBaseInputRef.current = input.trim();

      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang =
        language === 'kn' ? 'kn-IN' : language === 'hi' ? 'hi-IN' : 'en-US';

      recognition.onstart = () => {
        setIsListening(true);
        setMicToast(null);
      };

      recognition.onresult = (event: any) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; ++i) {
          transcript += event.results[i][0].transcript;
        }
        const spoken = transcript.trim();
        if (spoken) {
          const base = micBaseInputRef.current;
          setInput(base ? `${base} ${spoken}` : spoken);
        }
      };

      recognition.onspeechend = () => {
        try {
          recognition.stop();
        } catch {
          // Ignore stop errors
        }
      };

      recognition.onerror = (event: any) => {
        setIsListening(false);
        recognitionRef.current = null;
        const errType = event?.error;
        if (
          errType === 'not-allowed' ||
          errType === 'permission-denied' ||
          errType === 'service-not-allowed'
        ) {
          setMicToast({
            message: 'Mic blocked, please Allow in browser or type your message',
            canRetry: true,
          });
        } else if (errType === 'no-speech' || errType === 'aborted') {
          // Auto-stopped cleanly without error toast
        } else {
          setMicToast({
            message: 'Voice not supported, please type.',
            canRetry: false,
          });
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
      };

      recognition.start();
    } catch {
      setIsListening(false);
      recognitionRef.current = null;
      setMicToast({
        message: 'Mic blocked, please Allow in browser or type your message',
        canRetry: true,
      });
    }
  };

  const handleSpeechRecognition = async () => {
    if (isListening) {
      stopSpeechRecognition();
      return;
    }

    setMicToast(null);

    const SpeechRecognitionAPI =
      (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any })
        .SpeechRecognition ||
      (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any })
        .webkitSpeechRecognition;

    if (!SpeechRecognitionAPI) {
      setMicToast({
        message: 'Voice not supported, please type.',
        canRetry: false,
      });
      return;
    }

    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => track.stop());
      } catch {
        setMicToast({
          message: 'Mic blocked, please Allow in browser or type your message',
          canRetry: true,
        });
        return;
      }
    }

    startActualSpeechRecognition();
  };

  const handleTextToSpeech = (id: string, text: string) => {
    if (!('speechSynthesis' in window)) {
      setMicToast({
        message: 'Text-to-speech is not supported in this browser.',
        canRetry: false,
      });
      return;
    }

    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.lang = language === 'kn' ? 'kn-IN' : language === 'hi' ? 'hi-IN' : 'en-US';
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);

    setSpeakingId(id);
    window.speechSynthesis.speak(utterance);
  };

  useEffect(() => {
    const state = location.state as { initialPrompt?: string } | null;
    if (
      state?.initialPrompt &&
      prefillSentRef.current !== state.initialPrompt &&
      !conversationId
    ) {
      prefillSentRef.current = state.initialPrompt;
      void submitMessage(state.initialPrompt);
    }
  }, [location.state, conversationId]);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void submitMessage(input);
    }
  };

  if (loadingHistory) {
    return <PageLoader label="Loading conversation..." />;
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-transparent text-[#222222] dark:text-[#F8FAFC]">
      <div className="flex-1 overflow-y-auto px-3 sm:px-4 lg:px-6 py-4 sm:py-6">
        <div className="max-w-3xl mx-auto">
          {messages.length === 0 ? (
            <div className="py-3 sm:py-6 lg:py-10 space-y-6 sm:space-y-8">
              {user && (
                <div className="text-center space-y-0.5 px-2">
                  <p className="text-xs sm:text-sm font-semibold tracking-wide text-emerald-200 drop-shadow-xs">
                    Welcome to TOURISTA AI
                  </p>
                  <p className="text-sm sm:text-base font-medium text-white/95 drop-shadow-xs leading-snug">
                    Hii, {getGreetingFirstName(user.displayName, user.email)} 👋{'  '}Where do you want to travel today?
                  </p>
                </div>
              )}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-3 text-center max-w-2xl mx-auto"
              >
                <motion.div
                  initial={{ scale: 0.88, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                  className="flex justify-center"
                >
                  <div className="p-2 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 shadow-lg">
                    <BrandMark size="lg" showText={false} />
                  </div>
                </motion.div>
                <h1 className="text-2xl sm:text-4xl font-bold tracking-tight drop-shadow-sm">
                  <span className="bg-gradient-to-r from-emerald-200 via-white to-teal-300 bg-clip-text text-transparent animate-gradient-text">
                    {t('welcomeTitle')}
                  </span>
                </h1>
                <p className="text-sm sm:text-base text-white/85 max-w-xl mx-auto leading-relaxed drop-shadow-xs">
                  {t('welcomeSubtitle')}
                </p>
              </motion.div>

              {/* Quick Suggestion Chips — horizontal scroll on mobile, wrap on desktop */}
              <div
                aria-label="Quick travel prompts"
                className="flex flex-nowrap overflow-x-auto scrollbar-none gap-2 pb-1 -mx-1 px-1 md:flex-wrap md:justify-center md:overflow-visible"
              >
                {SUGGESTION_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => void submitMessage(chip)}
                    className="shrink-0 whitespace-nowrap min-h-[44px] md:min-h-[36px] px-4 py-2 rounded-full text-sm md:text-xs font-medium bg-white/90 dark:bg-[#0F172A]/85 text-[#182220] dark:text-slate-100 border border-white/40 dark:border-white/15 hover:border-emerald-400/70 hover:bg-white dark:hover:bg-[#1E293B] shadow-md backdrop-blur-md transition-colors cursor-pointer"
                  >
                    {chip}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 min-[410px]:grid-cols-2 gap-3.5 sm:gap-4">
                {STARTER_PROMPTS.map((item, idx) => (
                  <motion.button
                    key={item.title}
                    type="button"
                    initial={{ opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.45,
                      delay: 0.1 + idx * 0.08,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    whileHover={{ y: -5, scale: 1.015 }}
                    whileTap={{ scale: 0.985 }}
                    onClick={() => void submitMessage(item.prompt)}
                    className="group text-left rounded-2xl border border-white/25 bg-white/80 dark:bg-[#0F172A]/72 backdrop-blur-xl overflow-hidden hover:border-emerald-400/70 transition-colors duration-200 shadow-xl cursor-pointer flex flex-col min-w-0"
                  >
                    <div className="relative aspect-[16/9] w-full overflow-hidden">
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        loading={idx < 2 ? 'eager' : 'lazy'}
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          const target = e.currentTarget;
                          if (item.fallbackUrl && target.src !== item.fallbackUrl) {
                            target.src = item.fallbackUrl;
                          }
                        }}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
                      {item.badge && (
                        <span className="absolute bottom-2.5 left-3 text-[11px] font-semibold text-white bg-black/45 backdrop-blur-md px-2.5 py-0.5 rounded-full border border-white/20">
                          {item.badge}
                        </span>
                      )}
                    </div>
                    <div className="p-3.5 sm:p-4 space-y-1 flex-1 flex flex-col justify-between min-w-0">
                      <div>
                        <p className="text-sm font-semibold text-[#182220] dark:text-[#F8FAFC]">
                          {item.title}
                        </p>
                        <p className="mt-1 text-sm md:text-xs text-[#4B5563] dark:text-slate-300 leading-relaxed line-clamp-2">
                          {item.prompt}
                        </p>
                      </div>
                    </div>
                  </motion.button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4 sm:space-y-5 pb-4">
              {messages.map((msg, idx) => (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  className={
                    msg.role === 'user' ? 'flex justify-end' : 'flex justify-start'
                  }
                >
                  {msg.role === 'user' ? (
                    <div className="max-w-[88%] sm:max-w-[75%] rounded-2xl bg-[#176B58]/95 backdrop-blur-md border border-emerald-400/25 text-white px-4 py-3 text-[15px] leading-relaxed whitespace-pre-wrap shadow-lg">
                      {msg.content}
                    </div>
                  ) : (
                    <div className="w-full flex items-start gap-2 sm:gap-3 min-w-0">
                      <div
                        className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-white/90 dark:bg-[#0F172A]/85 backdrop-blur-md border border-white/40 dark:border-white/15 text-[#176B58] dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5 shadow-sm"
                        aria-hidden="true"
                      >
                        <Compass className={`w-4 h-4 ${msg.streaming ? 'animate-spin' : ''}`} />
                      </div>
                      <div className="flex-1 min-w-0 rounded-2xl bg-white/90 dark:bg-[#0F172A]/85 backdrop-blur-xl border border-white/45 dark:border-white/15 px-3.5 sm:px-5 py-3.5 shadow-lg space-y-2.5">
                        {msg.nearbyLoading ? (
                          <div className="space-y-3 py-1" role="status" aria-live="polite">
                            <div className="flex items-center gap-2.5 text-sm md:text-xs font-semibold text-[#176B58] dark:text-emerald-300">
                              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                              <span>
                                Searching places for {msg.nearbyQuery || 'destination'}...
                              </span>
                            </div>
                            <div className="h-36 sm:h-44 rounded-2xl skeleton-shimmer" />
                            <div className="grid grid-cols-1 min-[410px]:grid-cols-2 gap-3">
                              <div className="h-28 rounded-xl skeleton-shimmer" />
                              <div className="h-28 rounded-xl skeleton-shimmer" />
                            </div>
                          </div>
                        ) : msg.nearbyError && !msg.nearbyData ? (
                          <div className="py-3 px-2 space-y-3">
                            <p className="text-sm font-semibold text-[#182220] dark:text-white">
                              Could not load nearby places right now
                            </p>
                            <p className="text-xs text-[#5C636A] dark:text-slate-300">
                              {msg.nearbyError}
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                              <Button
                                variant="primary"
                                size="sm"
                                onClick={() => {
                                  const q = msg.nearbyQuery || '';
                                  setMessages((prev) =>
                                    prev.filter((m) => m.id !== msg.id),
                                  );
                                  if (q) void submitMessage(q, false, false);
                                }}
                              >
                                Try again
                              </Button>
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => {
                                  const q = msg.nearbyQuery || '';
                                  setMessages((prev) =>
                                    prev.filter((m) => m.id !== msg.id),
                                  );
                                  if (q) {
                                    void submitMessage(
                                      `Tell me about ${q}, top nearby places, food, and budget in INR.`,
                                      false,
                                      true,
                                    );
                                  }
                                }}
                              >
                                Show normal AI answer
                              </Button>
                            </div>
                          </div>
                        ) : msg.nearbyData ? (
                          <NearbyPlacesErrorBoundary
                            onRetry={() => {
                              const q = msg.nearbyQuery || msg.nearbyData?.query || '';
                              if (q) {
                                setMessages((prev) => prev.filter((m) => m.id !== msg.id));
                                void submitMessage(q, false, false);
                              }
                            }}
                          >
                            <NearbyPlacesView
                              data={msg.nearbyData}
                              onAskAi={(prompt) => void submitMessage(prompt, false, true)}
                              onShowTextAnswer={() =>
                                void submitMessage(
                                  `Tell me about ${msg.nearbyData?.mainPlace.name ?? 'this place'}, top places to visit, local food, and estimated budget in INR.`,
                                  false,
                                  true,
                                )
                              }
                            />
                          </NearbyPlacesErrorBoundary>
                        ) : msg.streaming && !msg.content ? (
                          <div className="space-y-3 py-1" role="status" aria-live="polite">
                            {msg.placeName && (
                              <NearbyPlacesErrorBoundary>
                                <UniversalPlaceCard
                                  placeName={msg.placeName}
                                  onNearbyPlaces={(name) =>
                                    void submitMessage(
                                      `nearby places near ${name}`,
                                      false,
                                      false,
                                    )
                                  }
                                  onFoodNearMe={(name) =>
                                    void submitMessage(
                                      `best food and restaurants near ${name}`,
                                      false,
                                      true,
                                    )
                                  }
                                />
                              </NearbyPlacesErrorBoundary>
                            )}
                            <div className="flex items-center gap-2.5 text-sm md:text-xs font-medium text-[#176B58] dark:text-emerald-300">
                              <span className="inline-flex items-center gap-1" aria-hidden="true">
                                <span
                                  className="w-2 h-2 rounded-full bg-[#176B58] dark:bg-emerald-400 animate-typing-dot"
                                  style={{ animationDelay: '0ms' }}
                                />
                                <span
                                  className="w-2 h-2 rounded-full bg-[#176B58] dark:bg-emerald-400 animate-typing-dot"
                                  style={{ animationDelay: '160ms' }}
                                />
                                <span
                                  className="w-2 h-2 rounded-full bg-[#176B58] dark:bg-emerald-400 animate-typing-dot"
                                  style={{ animationDelay: '320ms' }}
                                />
                              </span>
                              <span>{msg.statusText || 'Searching places...'}</span>
                            </div>
                            <div className="space-y-2">
                              <div className="h-3.5 w-3/4 rounded-md skeleton-shimmer" />
                              <div className="h-3.5 w-full rounded-md skeleton-shimmer" />
                              <div className="h-3.5 w-5/6 rounded-md skeleton-shimmer" />
                            </div>
                            <div className="grid grid-cols-1 min-[410px]:grid-cols-2 gap-2.5 pt-1">
                              <div className="h-20 rounded-xl skeleton-shimmer" />
                              <div className="h-20 rounded-xl skeleton-shimmer" />
                            </div>
                          </div>
                        ) : (
                          <div>
                            {msg.placeName && (
                              <NearbyPlacesErrorBoundary>
                                <UniversalPlaceCard
                                  placeName={msg.placeName}
                                  onNearbyPlaces={(name) =>
                                    void submitMessage(
                                      `nearby places near ${name}`,
                                      false,
                                      false,
                                    )
                                  }
                                  onFoodNearMe={(name) =>
                                    void submitMessage(
                                      `best food and restaurants near ${name}`,
                                      false,
                                      true,
                                    )
                                  }
                                />
                              </NearbyPlacesErrorBoundary>
                            )}
                            <FormattedProse content={msg.content} />
                            {msg.streaming && (
                              <span
                                className="inline-block w-2 h-4 ml-1 align-middle bg-[#176B58] dark:bg-emerald-400 animate-pulse rounded-[2px]"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                        )}

                        {!msg.streaming && !msg.nearbyData && !msg.nearbyLoading && !msg.placeName && msg.content && (() => {
                          const priorUserMsg =
                            idx > 0 && messages[idx - 1]?.role === 'user'
                              ? messages[idx - 1].content
                              : '';
                          const matched = matchDestinationsFromText(
                            msg.content + ' ' + priorUserMsg,
                          );
                          if (matched.length === 0) return null;

                          return (
                            <div className="pt-2 space-y-3">
                              {matched.slice(0, 2).map((dest) => (
                                <DestinationCardComponent
                                  key={dest.id}
                                  destination={{
                                    id: dest.id,
                                    name: dest.name,
                                    location: dest.location,
                                    category: dest.category,
                                    badge: dest.badge,
                                    description:
                                      language === 'kn' && dest.descriptionKn
                                        ? dest.descriptionKn
                                        : language === 'hi' && dest.descriptionHi
                                          ? dest.descriptionHi
                                          : dest.description,
                                    bestTimeToVisit: dest.bestTimeToVisit,
                                    estimatedBudget: dest.estimatedBudget,
                                    popularActivities: dest.popularActivities,
                                    imageUrl: dest.imageUrl,
                                    gallery: dest.gallery,
                                  }}
                                  onSave={(d) => {
                                    if (!user) return;
                                    void savePlace({
                                      name: d.name,
                                      location: d.location,
                                      city: d.location,
                                      category: d.category,
                                      description: d.description,
                                      bestTime: d.bestTimeToVisit,
                                      budget: d.estimatedBudget,
                                      imageUrl: d.imageUrl,
                                    }).catch(() => {
                                      // Ignore duplicate or transient save errors
                                    });
                                  }}
                                  onAskAbout={(d) => {
                                    void submitMessage(
                                      `Plan a 5-day customized travel itinerary and budget breakdown for ${d.name}, ${d.location}.`,
                                    );
                                  }}
                                  onAddToTrip={(d) => {
                                    navigate('/planner', {
                                      state: { destination: d.name },
                                    });
                                  }}
                                />
                              ))}
                            </div>
                          );
                        })()}

                        {!msg.streaming && msg.content && (
                          <div className="flex flex-wrap items-center gap-1.5 sm:gap-3 pt-1 text-sm md:text-xs text-[#5C636A] dark:text-[#94A3B8]">
                            <button
                              type="button"
                              onClick={() => void handleCopy(msg.id, msg.content)}
                              className="inline-flex items-center gap-1 min-h-[44px] md:min-h-0 px-2 md:px-0 hover:text-[#222222] dark:hover:text-[#F8FAFC] transition-colors cursor-pointer"
                            >
                              {copiedId === msg.id ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-[#176B58]" />
                                  <span className="text-[#176B58]">{t('copied')}</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  <span>{t('copy')}</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleTextToSpeech(msg.id, msg.content)}
                              className="inline-flex items-center gap-1 min-h-[44px] md:min-h-0 px-2 md:px-0 hover:text-[#222222] dark:hover:text-[#F8FAFC] transition-colors cursor-pointer"
                            >
                              {speakingId === msg.id ? (
                                <>
                                  <VolumeX className="w-3.5 h-3.5 text-[#176B58]" />
                                  <span className="text-[#176B58]">{t('stopAudio')}</span>
                                </>
                              ) : (
                                <>
                                  <Volume2 className="w-3.5 h-3.5" />
                                  <span>{t('readAloud')}</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleLike(msg.id)}
                              className={`inline-flex items-center justify-center gap-1 min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 hover:text-[#222222] dark:hover:text-[#F8FAFC] transition-colors cursor-pointer ${
                                msg.liked ? 'text-[#176B58] font-medium' : ''
                              }`}
                              aria-label="Like response"
                            >
                              <ThumbsUp className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDislike(msg.id)}
                              className={`inline-flex items-center justify-center gap-1 min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 hover:text-[#222222] dark:hover:text-[#F8FAFC] transition-colors cursor-pointer ${
                                msg.disliked ? 'text-[#DC2626] font-medium' : ''
                              }`}
                              aria-label="Dislike response"
                            >
                              <ThumbsDown className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => void handleShare(msg.content)}
                              className="inline-flex items-center gap-1 min-h-[44px] md:min-h-0 px-2 md:px-0 hover:text-[#222222] dark:hover:text-[#F8FAFC] transition-colors cursor-pointer"
                              aria-label="Share response"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                              <span>{t('share')}</span>
                            </button>

                            {idx === messages.length - 1 && !sending && (
                              <button
                                type="button"
                                onClick={handleRegenerate}
                                className="inline-flex items-center gap-1 min-h-[44px] md:min-h-0 px-2 md:px-0 text-[#176B58] dark:text-emerald-400 hover:underline cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>{t('regenerate')}</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </motion.div>
              ))}

              <div ref={bottomRef} />
            </div>
          )}
        </div>
      </div>

      {/* Glassmorphic Composer */}
      <div className="border-t border-white/25 dark:border-white/10 bg-white/88 dark:bg-[#0F172A]/88 backdrop-blur-xl px-3 sm:px-4 lg:px-6 py-2.5 md:py-3.5 shrink-0">
        <div className="max-w-3xl mx-auto space-y-2">
          {error && (
            <ErrorBanner
              title="Assistant notice"
              message={error}
              onDismiss={() => setError(null)}
            />
          )}

          {isListening && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-red-50/95 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 text-xs font-semibold text-red-700 dark:text-red-300"
            >
              <div className="flex items-center gap-2.5">
                <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-600" />
                </span>
                <span className="flex items-end gap-0.5 h-3.5" aria-hidden="true">
                  <span className="w-0.5 h-2 bg-red-500 rounded-full animate-pulse" />
                  <span className="w-0.5 h-3.5 bg-red-600 rounded-full animate-pulse" style={{ animationDelay: '150ms' }} />
                  <span className="w-0.5 h-2.5 bg-red-500 rounded-full animate-pulse" style={{ animationDelay: '300ms' }} />
                </span>
                <span>{t('listening') || 'Listening... speak now'}</span>
              </div>
              <button
                type="button"
                onClick={stopSpeechRecognition}
                className="px-2.5 py-1 min-h-[36px] rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                {t('stop') || 'Stop'}
              </button>
            </div>
          )}

          {micToast && (
            <div
              role="status"
              aria-live="polite"
              className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#111827] dark:bg-[#1E293B] text-white border border-white/15 shadow-lg text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <MicOff className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                <span className="truncate">{micToast.message}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {micToast.canRetry && (
                  <button
                    type="button"
                    onClick={() => void handleSpeechRecognition()}
                    className="px-2.5 py-1 min-h-[36px] rounded-lg bg-[#176B58] hover:bg-[#135949] text-white font-semibold text-xs transition-colors cursor-pointer"
                  >
                    Try Again
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMicToast(null)}
                  aria-label="Dismiss microphone notice"
                  className="p-1.5 rounded-md text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitMessage(input);
            }}
            className="flex items-end gap-2 rounded-[14px] border border-[#E5E7EB]/90 dark:border-white/15 bg-white/95 dark:bg-[#1E293B]/90 focus-within:border-[#176B58] focus-within:ring-2 focus-within:ring-[#176B58]/20 px-3 py-2 md:px-3.5 md:py-2.5 shadow-sm transition-all"
          >
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={t('promptPlaceholder')}
              rows={1}
              maxLength={TOKENS.limits.messageMax}
              aria-label="Travel assistant prompt"
              className={`flex-1 min-w-0 bg-transparent text-base md:text-sm text-[#222222] dark:text-[#F8FAFC] placeholder:text-[#5C636A]/80 dark:placeholder:text-[#94A3B8] placeholder:truncate resize-none focus:outline-none max-h-32 py-2 md:py-1.5 leading-relaxed ${
                !input ? 'whitespace-nowrap overflow-hidden' : ''
              }`}
            />

            <button
              type="button"
              onClick={() => setPhotoModalOpen(true)}
              aria-label="Identify place from photo"
              title="Identify Place from Photo"
              className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 flex items-center justify-center p-2 rounded-lg text-[#5C636A] dark:text-[#94A3B8] hover:bg-white dark:hover:bg-[#334155] hover:text-[#176B58] dark:hover:text-emerald-400 transition-colors cursor-pointer shrink-0"
            >
              <Camera className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => void handleSpeechRecognition()}
              aria-label={isListening ? 'Stop voice dictation' : 'Voice dictation'}
              className={`min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 flex items-center justify-center p-2 rounded-lg transition-colors cursor-pointer shrink-0 ${
                isListening
                  ? 'bg-[#DC2626] text-white animate-pulse'
                  : 'text-[#5C636A] dark:text-[#94A3B8] hover:bg-white dark:hover:bg-[#334155] hover:text-[#222222] dark:hover:text-[#F8FAFC]'
              }`}
              title={isListening ? 'Stop voice dictation' : 'Voice dictation'}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            {sending ? (
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={handleStopGeneration}
                leftIcon={<Square className="w-3.5 h-3.5" />}
              >
                {t('stop')}
              </Button>
            ) : (
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={!input.trim()}
                aria-label="Send message"
                rightIcon={<ArrowUp className="w-4 h-4" />}
              >
                {t('send')}
              </Button>
            )}
          </form>

          <div className="hidden md:flex items-center justify-between text-[11px] text-[#5C636A] dark:text-[#94A3B8] px-1">
            <span>
              Press Enter to send · Shift + Enter for new line
            </span>
            <span className="tabular-nums">
              {input.length} / {TOKENS.limits.messageMax}
            </span>
          </div>
        </div>
      </div>

      <PhotoToPlaceModal
        open={photoModalOpen}
        onClose={() => setPhotoModalOpen(false)}
        onAskTourista={(prompt) => void submitMessage(prompt, false, true)}
      />
    </div>
  );
}
