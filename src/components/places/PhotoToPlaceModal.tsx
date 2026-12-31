import { ChangeEvent, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bookmark,
  Camera,
  Check,
  Clock,
  Compass,
  History,
  ImagePlus,
  IndianRupee,
  Loader2,
  MapPin,
  MessageSquare,
  Plus,
  RefreshCw,
  Sparkles,
  Utensils,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  identifyPlaceFromPhoto,
  listPhotoHistory,
  savePhotoHistoryItem,
  savePlace,
} from '../../services/mongoService';
import type { PhotoHistoryEntry, PhotoIdentificationResult } from '../../types';
import { compressImageFileForUpload } from '../../utils/imageCompress';
import { getCrowdBadgeStyle } from '../../utils/hiddenGems';
import { Button } from '../ui/Button';

const LOCAL_PHOTO_HISTORY_KEY = 'tourista_photo_history_v1';

interface PhotoToPlaceModalProps {
  open: boolean;
  onClose: () => void;
  onAskTourista?: (prompt: string) => void;
}

function loadGuestHistory(): PhotoHistoryEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_PHOTO_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 12) : [];
  } catch {
    return [];
  }
}

function saveGuestHistory(entry: PhotoHistoryEntry) {
  try {
    const existing = loadGuestHistory().filter(
      (i) => i.placeName.toLowerCase() !== entry.placeName.toLowerCase(),
    );
    localStorage.setItem(
      LOCAL_PHOTO_HISTORY_KEY,
      JSON.stringify([entry, ...existing].slice(0, 12)),
    );
  } catch {
    // Ignore storage quota issues
  }
}

export function PhotoToPlaceModal({
  open,
  onClose,
  onAskTourista,
}: PhotoToPlaceModalProps) {
  const navigate = useNavigate();
  const { user, exitGuestToLogin } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [lastCompressed, setLastCompressed] = useState<{
    base64Data: string;
    mimeType: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PhotoIdentificationResult | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [savingPlace, setSavingPlace] = useState(false);
  const [placeSaved, setPlaceSaved] = useState(false);
  const [history, setHistory] = useState<PhotoHistoryEntry[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (user) {
      listPhotoHistory()
        .then((items) => setHistory(items))
        .catch(() => setHistory(loadGuestHistory()));
    } else {
      setHistory(loadGuestHistory());
    }
  }, [open, user]);

  if (!open) return null;

  const persistHistory = async (res: PhotoIdentificationResult) => {
    if (res.needsClearerPhoto || !res.placeName || res.placeName.toLowerCase() === 'unknown') {
      return;
    }
    const localEntry: PhotoHistoryEntry = {
      id: `local_${Date.now()}`,
      ownerId: user?.uid || 'guest',
      placeName: res.placeName,
      city: res.city,
      state: res.state,
      confidence: res.confidence,
      category: res.category,
      sourceLabel: res.sourceLabel,
      imageUrl: res.imageUrl,
      shortHistory: res.shortHistory,
      bestTimeToVisit: res.bestTimeToVisit,
      entryFee: res.entryFee,
      timings: res.timings,
      tips: res.tips,
      createdAt: new Date().toISOString(),
    };
    if (user) {
      try {
        const saved = await savePhotoHistoryItem({
          placeName: res.placeName,
          city: res.city,
          state: res.state,
          confidence: res.confidence,
          category: res.category,
          sourceLabel: res.sourceLabel,
          imageUrl: res.imageUrl,
          shortHistory: res.shortHistory,
          bestTimeToVisit: res.bestTimeToVisit,
          entryFee: res.entryFee,
          timings: res.timings,
          tips: res.tips,
        });
        setHistory((prev) => [saved, ...prev].slice(0, 15));
        return;
      } catch {
        // Fallback to localStorage history
      }
    }
    saveGuestHistory(localEntry);
    setHistory((prev) => [localEntry, ...prev].slice(0, 12));
  };

  const runIdentification = async (payload: {
    imageBase64?: string;
    mimeType?: string;
    selectedPlace?: string;
    selectedCity?: string;
  }) => {
    setLoading(true);
    setError(null);
    setSavedNotice(null);
    setPlaceSaved(false);
    try {
      const identified = await identifyPlaceFromPhoto(payload);
      setResult(identified);
      await persistHistory(identified);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not identify this photo right now. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    setResult(null);
    setSavedNotice(null);
    setShowHistory(false);

    try {
      const compressed = await compressImageFileForUpload(file, 1024, 0.78);
      setPreviewUrl(compressed.previewDataUrl);
      setLastCompressed({
        base64Data: compressed.base64Data,
        mimeType: compressed.mimeType,
      });
      await runIdentification({
        imageBase64: compressed.base64Data,
        mimeType: compressed.mimeType,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to read this image. Please upload a JPEG, PNG, or WebP photo.',
      );
    }
  };

  const handlePickCandidate = (placeName: string, city: string) => {
    void runIdentification({ selectedPlace: placeName, selectedCity: city });
  };

  const handleSavePlace = async () => {
    if (!result || savingPlace) return;
    if (!user) {
      setSavedNotice('Please sign in to save places to your account.');
      exitGuestToLogin();
      return;
    }
    setSavingPlace(true);
    try {
      await savePlace({
        name: result.placeName,
        city: result.city,
        location: result.state || result.city,
        category: result.category,
        description: result.shortHistory,
        bestTime: result.bestTimeToVisit,
        bestTimeToVisit: result.bestTimeToVisit,
        budget: result.entryFee,
        imageUrl: result.imageUrl,
      });
      setPlaceSaved(true);
      setSavedNotice(`Saved "${result.placeName}" to Saved Places.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save this place.');
    } finally {
      setSavingPlace(false);
    }
  };

  const handleAddToTrip = () => {
    if (!result) return;
    onClose();
    navigate('/planner', {
      state: {
        destination: result.city !== 'Unknown' ? result.city : result.placeName,
        title: `Trip to ${result.placeName}`,
      },
    });
  };

  const handleAsk = () => {
    if (!result) return;
    const prompt = `Tell me more about ${result.placeName} in ${result.city}, including timings, entry fee in INR, hidden gems within 10 km, and nearby food spots.`;
    onClose();
    if (onAskTourista) {
      onAskTourista(prompt);
    } else {
      navigate('/', { state: { initialPrompt: prompt } });
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-end md:items-center justify-center bg-black/70 backdrop-blur-xs p-0 md:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Identify Place from Photo"
    >
      <div
        className="w-full md:max-w-2xl max-h-[90dvh] md:max-h-[88vh] flex flex-col rounded-t-3xl md:rounded-2xl bg-white dark:bg-[#0F172A] border border-neutral-200 dark:border-neutral-800 shadow-2xl overflow-hidden text-[#222222] dark:text-[#F8FAFC]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#ECF4F2] dark:bg-[#176B58]/25 text-[#176B58] dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Camera className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold truncate">
                Identify Place from Photo
              </h2>
              <p className="text-xs text-[#5C636A] dark:text-neutral-400 truncate">
                Upload or snap any landmark, temple, palace, or beach
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {history.length > 0 && (
              <button
                type="button"
                onClick={() => setShowHistory((v) => !v)}
                className="min-h-[44px] md:min-h-[36px] inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-medium border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
              >
                <History className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">History ({history.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close photo identifier"
              className="min-w-[44px] min-h-[44px] md:min-w-[36px] md:min-h-[36px] flex items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content with safe-area bottom padding on mobile */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-5">
          {/* Hidden file & camera inputs */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/*"
            onChange={(e) => void handleFileSelected(e)}
            className="hidden"
            data-testid="photo-upload-input"
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => void handleFileSelected(e)}
            className="hidden"
          />

          {/* Upload / Camera Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              disabled={loading}
              className="min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#176B58] hover:bg-[#135949] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              <Camera className="w-4 h-4" />
              <span>Take Photo</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={loading}
              className="min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#1E293B] hover:border-[#176B58] text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              <ImagePlus className="w-4 h-4 text-[#176B58] dark:text-emerald-400" />
              <span>Upload from Gallery</span>
            </button>
          </div>

          <p className="text-[11px] text-[#5C636A] dark:text-neutral-400 text-center">
            Photos are compressed automatically in your browser before analysis (JPEG, PNG, WebP).
          </p>

          {/* Error state with Retry */}
          {error && (
            <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-rose-800 dark:text-rose-200">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                <span>{error}</span>
              </div>
              {lastCompressed && (
                <button
                  type="button"
                  onClick={() =>
                    void runIdentification({
                      imageBase64: lastCompressed.base64Data,
                      mimeType: lastCompressed.mimeType,
                    })
                  }
                  className="min-h-[40px] px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Retry
                </button>
              )}
            </div>
          )}

          {/* Loading Skeleton */}
          {loading && (
            <div className="space-y-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4" role="status">
              <div className="flex items-center gap-2 text-sm font-medium text-[#176B58] dark:text-emerald-300">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Analyzing landmark & checking Tourista Database...</span>
              </div>
              <div className="h-44 rounded-xl skeleton-shimmer" />
              <div className="h-4 w-2/3 rounded skeleton-shimmer" />
              <div className="h-4 w-full rounded skeleton-shimmer" />
              <div className="grid grid-cols-2 gap-2">
                <div className="h-12 rounded-xl skeleton-shimmer" />
                <div className="h-12 rounded-xl skeleton-shimmer" />
              </div>
            </div>
          )}

          {/* Past History Drawer */}
          {showHistory && !loading && (
            <div className="space-y-2.5 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-4 bg-neutral-50/70 dark:bg-[#1E293B]/60">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <History className="w-4 h-4 text-[#176B58] dark:text-emerald-400" />
                Recently Identified Places
              </h3>
              <div className="space-y-2">
                {history.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setShowHistory(false);
                      handlePickCandidate(item.placeName, item.city);
                    }}
                    className="w-full text-left p-3 rounded-xl bg-white dark:bg-[#0F172A] border border-neutral-200 dark:border-neutral-700 hover:border-[#176B58] flex items-center justify-between gap-2 cursor-pointer min-h-[44px]"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{item.placeName}</p>
                      <p className="text-xs text-[#5C636A] dark:text-neutral-400 truncate">
                        {item.city} · {item.sourceLabel}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-[#176B58] dark:text-emerald-300 shrink-0 tabular-nums">
                      {item.confidence}%
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Low Confidence Result — Ask for clearer photo + Top 3 Matches */}
          {!loading && result && result.needsClearerPhoto && (
            <div className="rounded-2xl border border-amber-300 dark:border-amber-700/60 bg-amber-50/70 dark:bg-amber-950/25 p-4 space-y-4">
              {previewUrl && (
                <img
                  src={previewUrl}
                  alt="Uploaded travel photo"
                  className="w-full h-44 object-cover rounded-xl border border-amber-200/70"
                />
              )}
              <div className="space-y-1">
                <p className="text-sm font-bold text-amber-900 dark:text-amber-200">
                  We aren&apos;t completely sure yet ({result.confidence}% confidence)
                </p>
                <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                  Please upload a clearer, well-lit photo showing the main structure — or pick one of the top possible matches below:
                </p>
              </div>
              {result.possibleMatches.length > 0 && (
                <div className="space-y-2">
                  {result.possibleMatches.slice(0, 3).map((match) => (
                    <button
                      key={`${match.placeName}-${match.city}`}
                      type="button"
                      onClick={() => handlePickCandidate(match.placeName, match.city)}
                      className="w-full text-left p-3 rounded-xl bg-white dark:bg-[#1E293B] border border-amber-200 dark:border-amber-800/50 hover:border-[#176B58] transition-colors cursor-pointer min-h-[44px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold">{match.placeName}</p>
                        <span className="text-xs font-medium text-amber-700 dark:text-amber-300 tabular-nums">
                          {match.confidence}% match
                        </span>
                      </div>
                      <p className="text-xs text-[#5C636A] dark:text-neutral-400 mt-0.5">
                        {match.city} · {match.reason}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* High Confidence Identified Card */}
          {!loading && result && !result.needsClearerPhoto && (
            <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#1E293B] overflow-hidden shadow-md">
              <div className="relative h-48 sm:h-56 bg-neutral-900 overflow-hidden">
                <img
                  src={previewUrl || result.imageUrl || ''}
                  alt={result.placeName}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold backdrop-blur-md border ${
                      result.matchedFromDb
                        ? 'bg-emerald-600/90 text-white border-emerald-400/50'
                        : 'bg-sky-600/90 text-white border-sky-400/50'
                    }`}
                  >
                    {result.sourceLabel}
                  </span>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-black/60 text-white border border-white/20 tabular-nums">
                    {result.confidence}% match
                  </span>
                </div>
                <div className="absolute bottom-3 left-4 right-4 text-white">
                  <p className="text-xs uppercase tracking-wider text-emerald-300 font-semibold">
                    {result.category}
                  </p>
                  <h3 className="text-xl sm:text-2xl font-bold">{result.placeName}</h3>
                  <p className="text-xs text-slate-200 flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-emerald-300" />
                    <span>
                      {result.city}
                      {result.state && result.state !== result.city ? `, ${result.state}` : ''}
                    </span>
                  </p>
                </div>
              </div>

              <div className="p-4 sm:p-5 space-y-4">
                {savedNotice && (
                  <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300/60 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                    <Check className="w-4 h-4 shrink-0" />
                    <span>{savedNotice}</span>
                  </div>
                )}

                {result.shortHistory && (
                  <p className="text-sm text-neutral-700 dark:text-neutral-200 leading-relaxed">
                    {result.shortHistory}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="rounded-xl bg-neutral-50 dark:bg-[#0F172A] border border-neutral-200 dark:border-neutral-800 p-3 space-y-1">
                    <span className="flex items-center gap-1 text-[#5C636A] dark:text-neutral-400">
                      <Clock className="w-3.5 h-3.5 text-[#176B58] dark:text-emerald-400" />
                      Timings
                    </span>
                    <p className="font-semibold text-[#222222] dark:text-white">{result.timings}</p>
                  </div>
                  <div className="rounded-xl bg-neutral-50 dark:bg-[#0F172A] border border-neutral-200 dark:border-neutral-800 p-3 space-y-1">
                    <span className="flex items-center gap-1 text-[#5C636A] dark:text-neutral-400">
                      <IndianRupee className="w-3.5 h-3.5 text-[#176B58] dark:text-emerald-400" />
                      Entry Fee
                    </span>
                    <p className="font-semibold text-[#222222] dark:text-white">{result.entryFee}</p>
                  </div>
                  <div className="rounded-xl bg-neutral-50 dark:bg-[#0F172A] border border-neutral-200 dark:border-neutral-800 p-3 space-y-1">
                    <span className="flex items-center gap-1 text-[#5C636A] dark:text-neutral-400">
                      <Compass className="w-3.5 h-3.5 text-[#176B58] dark:text-emerald-400" />
                      Best Time
                    </span>
                    <p className="font-semibold text-[#222222] dark:text-white">{result.bestTimeToVisit}</p>
                  </div>
                </div>

                {result.tips && (
                  <p className="text-xs rounded-xl bg-amber-50 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/40 p-3 text-amber-900 dark:text-amber-200">
                    <strong>Tip:</strong> {result.tips}
                  </p>
                )}

                {result.hiddenGems.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#5C636A] dark:text-neutral-400">
                      Quiet Hidden Gems Nearby
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {result.hiddenGems.map((g) => {
                        const badge = getCrowdBadgeStyle(g.crowdLevel);
                        return (
                          <div
                            key={g.name}
                            className="p-2.5 rounded-xl bg-neutral-50 dark:bg-[#0F172A] border border-neutral-200 dark:border-neutral-800 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold truncate">{g.name}</span>
                              <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${badge.bgClass} ${badge.textClass}`}>
                                {g.crowdLevel || 'Low'}
                              </span>
                            </div>
                            {g.localTip && (
                              <p className="text-[11px] text-[#5C636A] dark:text-neutral-400 line-clamp-1">
                                {g.localTip}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {(result.nearbyFood.length > 0 || result.nearbyHotels.length > 0) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    {result.nearbyFood.length > 0 && (
                      <div className="p-3 rounded-xl bg-neutral-50 dark:bg-[#0F172A] border border-neutral-200 dark:border-neutral-800 space-y-1.5">
                        <p className="font-semibold flex items-center gap-1.5">
                          <Utensils className="w-3.5 h-3.5 text-amber-500" />
                          Nearby Food
                        </p>
                        {result.nearbyFood.map((f) => (
                          <p key={f.name} className="text-[11px] text-[#5C636A] dark:text-neutral-300 truncate">
                            {f.name} {f.costForTwoInr ? `· ${f.costForTwoInr}` : ''}
                          </p>
                        ))}
                      </div>
                    )}
                    {result.nearbyHotels.length > 0 && (
                      <div className="p-3 rounded-xl bg-neutral-50 dark:bg-[#0F172A] border border-neutral-200 dark:border-neutral-800 space-y-1.5">
                        <p className="font-semibold">Nearby Stays</p>
                        {result.nearbyHotels.map((h) => (
                          <p key={h.name} className="text-[11px] text-[#5C636A] dark:text-neutral-300">
                            {h.name}{h.note ? ` — ${h.note}` : ''}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* 4 Action Buttons */}
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
                  <Button
                    variant="primary"
                    size="sm"
                    leftIcon={<Plus className="w-3.5 h-3.5" />}
                    onClick={handleAddToTrip}
                  >
                    Add to My Trip
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={savingPlace}
                    leftIcon={placeSaved ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                    onClick={() => void handleSavePlace()}
                  >
                    {placeSaved ? 'Saved' : 'Save Place'}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<Sparkles className="w-3.5 h-3.5" />}
                    onClick={handleAddToTrip}
                  >
                    Plan Trip Here
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<MessageSquare className="w-3.5 h-3.5" />}
                    onClick={handleAsk}
                  >
                    Ask Tourista
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
