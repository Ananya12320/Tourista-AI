import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import { Check, Copy, Download, Share2, X } from 'lucide-react';
import { Button } from './Button';

export const TOURISTA_APP_SHARE_URL = 'https://tourista-ai-blond.vercel.app/';

interface ShareAppModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ShareAppModal({ isOpen, onClose }: ShareAppModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [qrError, setQrError] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setQrError(false);
    setCopied(false);
    setShareNote(null);

    QRCode.toDataURL(TOURISTA_APP_SHARE_URL, {
      errorCorrectionLevel: 'M',
      margin: 4,
      width: 640,
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrError(true);
      });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      active = false;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(TOURISTA_APP_SHARE_URL);
      setCopied(true);
      setShareNote(null);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setShareNote('Unable to copy automatically — please select and copy the link above.');
    }
  };

  const handleShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'TOURISTA AI',
          text: 'Scan or open TOURISTA AI — Your Personal AI Travel Companion',
          url: TOURISTA_APP_SHARE_URL,
        });
        setShareNote(null);
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
        await handleCopy();
      }
      return;
    }
    await handleCopy();
    setShareNote('Share sheet not available on this browser — link copied instead.');
  };

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = 'tourista-ai-qr.png';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 pb-[max(1rem,env(safe-area-inset-bottom))] bg-black/65 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-app-qr-title"
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#1E293B] border border-[#E5E7EB] dark:border-[#334155] text-[#222222] dark:text-[#F8FAFC] shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 pt-4 pb-3 border-b border-[#E5E7EB] dark:border-[#334155] flex items-center justify-between gap-3 shrink-0">
          <h2
            id="share-app-qr-title"
            className="text-base sm:text-lg font-semibold tracking-tight"
          >
            Scan to Open TOURISTA AI
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Share App QR modal"
            className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] -mr-2 flex items-center justify-center rounded-lg text-[#5C636A] dark:text-[#94A3B8] hover:text-[#222222] dark:hover:text-[#F8FAFC] hover:bg-neutral-100 dark:hover:bg-[#334155]/60 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex flex-col items-center text-center space-y-4">
          <div className="bg-white p-3 sm:p-4 rounded-2xl border border-[#E5E7EB] shadow-xs flex items-center justify-center">
            {qrError ? (
              <div className="w-56 h-56 sm:w-64 sm:h-64 flex items-center justify-center text-xs text-rose-600 px-4">
                Could not generate QR code. Please use the Copy Link button below.
              </div>
            ) : qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="QR code linking to https://tourista-ai-blond.vercel.app/"
                className="w-56 h-56 sm:w-64 sm:h-64 block"
                style={{ imageRendering: 'pixelated' }}
              />
            ) : (
              <div className="w-56 h-56 sm:w-64 sm:h-64 rounded-xl skeleton-shimmer" />
            )}
          </div>

          <div className="space-y-1.5 w-full">
            <p className="text-sm font-medium text-[#222222] dark:text-[#F8FAFC]">
              Point your phone camera at this code
            </p>
            <p className="text-xs font-mono text-[#176B58] dark:text-emerald-400 bg-[#ECF4F2] dark:bg-[#176B58]/20 border border-[#176B58]/20 rounded-lg px-3 py-2 break-all select-all">
              {TOURISTA_APP_SHARE_URL}
            </p>
          </div>

          {shareNote && (
            <p className="text-xs text-[#5C636A] dark:text-[#94A3B8]">
              {shareNote}
            </p>
          )}

          <div className="grid grid-cols-2 gap-2.5 w-full pt-1">
            <Button
              type="button"
              variant="secondary"
              size="md"
              leftIcon={copied ? <Check className="w-4 h-4 text-[#176B58]" /> : <Copy className="w-4 h-4" />}
              onClick={() => void handleCopy()}
              className="min-h-[44px]"
            >
              {copied ? 'Copied!' : 'Copy Link'}
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              leftIcon={<Share2 className="w-4 h-4" />}
              onClick={() => void handleShare()}
              className="min-h-[44px]"
            >
              Share
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="md"
              leftIcon={<Download className="w-4 h-4" />}
              onClick={handleDownload}
              disabled={!qrDataUrl}
              className="col-span-2 min-h-[44px]"
            >
              Download QR
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
