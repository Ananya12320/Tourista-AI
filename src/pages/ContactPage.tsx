import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, Clock, Mail, MessageSquare, QrCode, Send, ShieldAlert } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Input';
import { ShareAppModal } from '../components/ui/ShareAppModal';

const SUBJECT_OPTIONS = [
  'Bug / Error Report',
  'Feature Request',
  'Account or Login Issue',
  'Database or AI Chat Issue',
  'General Inquiry / Partnership',
  'Other',
];

export function ContactPage() {
  const { user, profile } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState(SUBJECT_OPTIONS[0]);
  const [message, setMessage] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ticketResult, setTicketResult] = useState<{ id: string; reference: string } | null>(null);
  const [shareOpen, setShareOpen] = useState(false);

  useEffect(() => {
    if (profile?.displayName || user?.displayName) {
      setName(profile?.displayName || user?.displayName || '');
    }
    if (user?.email) {
      setEmail(user.email);
    }
  }, [profile?.displayName, user?.displayName, user?.email]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setTicketResult(null);

    const cleanMessage = message.trim();
    if (!cleanMessage) {
      setError('Please enter a message describing your problem or request.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/support/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user?.uid,
          userName: name.trim() || 'Traveler',
          email: email.trim() || 'traveler@tourista.ai',
          subject,
          message: cleanMessage,
          screenshotUrl: screenshotUrl.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to submit support ticket.');
      }

      setTicketResult({
        id: data.item?.id || 'T1234',
        reference: data.reference || 'Ticket submitted successfully!',
      });
      setMessage('');
      setScreenshotUrl('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to submit ticket. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-3.5 sm:px-4 lg:px-8 py-5 sm:py-8 bg-neutral-50/50 dark:bg-[#0F172A] text-[#222222] dark:text-[#F8FAFC]">
      <div className="max-w-3xl mx-auto space-y-6 sm:space-y-8">
        {/* Header */}
        <div className="space-y-2 text-center sm:text-left">
          <div className="flex items-center justify-center sm:justify-start gap-2.5 text-[#176B58] dark:text-emerald-400">
            <Mail className="w-6 h-6 shrink-0" aria-hidden="true" />
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#222222] dark:text-[#F8FAFC]">
              Contact Us &amp; Report a Problem
            </h1>
          </div>
          <p className="text-sm sm:text-base text-[#5C636A] dark:text-[#94A3B8]">
            We value your feedback and are here to help resolve any issues quickly.
          </p>
        </div>

        {/* Quick Contact Info Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#1E293B] p-4 sm:p-5 space-y-2 shadow-2xs">
            <div className="flex items-center gap-2 text-[#176B58] dark:text-emerald-400">
              <Mail className="w-5 h-5" />
              <h2 className="text-sm font-semibold">Direct Email</h2>
            </div>
            <p className="text-xs text-[#5C636A] dark:text-[#94A3B8]">
              Send us an email anytime at:
            </p>
            <a
              href="mailto:support@tourista.ai"
              className="inline-block text-sm font-semibold text-[#176B58] dark:text-emerald-400 hover:underline"
            >
              support@tourista.ai
            </a>
          </div>

          <div className="rounded-2xl border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#1E293B] p-4 sm:p-5 space-y-2 shadow-2xs">
            <div className="flex items-center gap-2 text-[#176B58] dark:text-emerald-400">
              <Clock className="w-5 h-5" />
              <h2 className="text-sm font-semibold">Response Time</h2>
            </div>
            <p className="text-xs text-[#5C636A] dark:text-[#94A3B8]">
              We typically reply within <span className="font-semibold text-[#222222] dark:text-[#F8FAFC]">24 hours</span> on business days.
            </p>
          </div>
        </div>

        {/* Success Banner */}
        {ticketResult && (
          <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-5 space-y-2 text-emerald-900 dark:text-emerald-200 shadow-2xs">
            <div className="flex items-center gap-2.5 font-semibold text-base">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Ticket #{ticketResult.id} Submitted Successfully!</span>
            </div>
            <p className="text-xs sm:text-sm">
              {ticketResult.reference} Our engineering and support team has received your ticket and will email you shortly.
            </p>
          </div>
        )}

        {/* Error Banner */}
        {error && (
          <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 p-4 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Contact / Ticket Form */}
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-[#E5E7EB] dark:border-[#334155] bg-white dark:bg-[#1E293B] p-5 sm:p-6 space-y-4 shadow-2xs"
        >
          <h2 className="text-base font-semibold text-[#222222] dark:text-[#F8FAFC]">
            Submit a Support Ticket
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#5C636A] dark:text-[#94A3B8] mb-1">
                Your Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Traveler Name"
                className="w-full min-h-[44px] bg-neutral-50 dark:bg-[#090D16] text-[#222222] dark:text-[#F8FAFC] text-sm px-3 py-2 border border-[#E5E7EB] dark:border-[#334155] rounded-xl focus:outline-none focus:border-[#176B58]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5C636A] dark:text-[#94A3B8] mb-1">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full min-h-[44px] bg-neutral-50 dark:bg-[#090D16] text-[#222222] dark:text-[#F8FAFC] text-sm px-3 py-2 border border-[#E5E7EB] dark:border-[#334155] rounded-xl focus:outline-none focus:border-[#176B58]"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5C636A] dark:text-[#94A3B8] mb-1">
              Subject / Category
            </label>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full min-h-[44px] bg-neutral-50 dark:bg-[#090D16] text-[#222222] dark:text-[#F8FAFC] text-sm px-3 py-2 border border-[#E5E7EB] dark:border-[#334155] rounded-xl focus:outline-none focus:border-[#176B58]"
            >
              {SUBJECT_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5C636A] dark:text-[#94A3B8] mb-1">
              Describe the problem or inquiry in detail
            </label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={5}
              placeholder="Please describe what happened, steps to reproduce, or your question..."
              className="w-full bg-neutral-50 dark:bg-[#090D16] text-[#222222] dark:text-[#F8FAFC] text-sm p-3 border border-[#E5E7EB] dark:border-[#334155] rounded-xl focus:outline-none focus:border-[#176B58]"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#5C636A] dark:text-[#94A3B8] mb-1">
              Screenshot URL (Optional)
            </label>
            <input
              type="url"
              value={screenshotUrl}
              onChange={(e) => setScreenshotUrl(e.target.value)}
              placeholder="https://imgur.com/... or image URL"
              className="w-full min-h-[44px] bg-neutral-50 dark:bg-[#090D16] text-[#222222] dark:text-[#F8FAFC] text-sm px-3 py-2 border border-[#E5E7EB] dark:border-[#334155] rounded-xl focus:outline-none focus:border-[#176B58]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="md"
              className="min-h-[44px]"
              onClick={() => setShareOpen(true)}
              leftIcon={<QrCode className="w-4 h-4" />}
            >
              Share App QR
            </Button>

            <Button
              type="submit"
              variant="primary"
              size="md"
              className="min-h-[44px] px-6"
              disabled={submitting}
              leftIcon={<Send className="w-4 h-4" />}
            >
              {submitting ? 'Submitting Ticket...' : 'Submit Support Ticket'}
            </Button>
          </div>
        </form>
      </div>

      <ShareAppModal isOpen={shareOpen} onClose={() => setShareOpen(false)} />
    </div>
  );
}
