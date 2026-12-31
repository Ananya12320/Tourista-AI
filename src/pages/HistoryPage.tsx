import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { History, LogIn, MessageSquare, Plus, Search, Trash2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { deleteConversation } from '../services/mongoService';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorBanner } from '../components/ui/ErrorState';
import { Input } from '../components/ui/Input';
import { SkeletonBlock } from '../components/ui/LoadingState';

export function HistoryPage() {
  const navigate = useNavigate();
  const {
    user,
    signingIn,
    exitGuestToLogin,
    conversations,
    conversationsLoading,
    refreshConversations,
  } = useAuth();

  const [searchQuery, setSearchQuery] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        (c.lastMessagePreview?.toLowerCase().includes(q) ?? false) ||
        (c.destination?.toLowerCase().includes(q) ?? false),
    );
  }, [conversations, searchQuery]);

  const handleDelete = async (id: string) => {
    setError(null);
    setDeletingId(id);
    try {
      await deleteConversation(id);
      await refreshConversations();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to delete conversation.',
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-3.5 sm:px-4 lg:px-8 py-5 sm:py-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-semibold text-[#222222] dark:text-[#F8FAFC]">
              Chat History
            </h1>
            <p className="mt-1 text-sm text-[#5C636A] dark:text-[#94A3B8]">
              Revisit, search, and manage your saved travel planning conversations.
            </p>
          </div>
          <Button
            variant="primary"
            size="md"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={() => navigate('/')}
            className="w-full sm:w-auto shrink-0"
          >
            New Conversation
          </Button>
        </div>

        {error && (
          <ErrorBanner
            title="Could not update history"
            message={error}
            onDismiss={() => setError(null)}
          />
        )}

        {!user ? (
          <EmptyState
            icon={<History className="w-5 h-5" />}
            title="Sign in to sync chat history"
            description="Your saved travel conversations and planning threads are stored securely per account in MongoDB Atlas."
            action={
              <Button
                variant="primary"
                size="md"
                loading={signingIn}
                leftIcon={<LogIn className="w-4 h-4" />}
                onClick={exitGuestToLogin}
              >
                Sign In to Save Chats
              </Button>
            }
          />
        ) : (
          <>
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#5C636A] dark:text-[#94A3B8] absolute left-3.5 top-3.5 md:top-3 pointer-events-none"
                aria-hidden="true"
              />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search conversations by destination or topic..."
                aria-label="Search chat history"
                className="pl-10"
              />
            </div>

            {conversationsLoading ? (
              <div className="border border-[#E5E7EB] dark:border-[#334155] rounded-[12px] p-5 bg-white dark:bg-[#1E293B]">
                <SkeletonBlock lines={4} />
              </div>
            ) : filtered.length === 0 ? (
              <EmptyState
                icon={<MessageSquare className="w-5 h-5" />}
                title={
                  searchQuery.trim()
                    ? 'No matching conversations'
                    : 'No conversations saved yet'
                }
                description={
                  searchQuery.trim()
                    ? 'Try clearing your search filter or start a new travel planning chat.'
                    : 'Start a conversation with TOURISTA AI to see your trip threads listed here.'
                }
                action={
                  <Button
                    variant="secondary"
                    size="md"
                    onClick={() => {
                      if (searchQuery.trim()) setSearchQuery('');
                      else navigate('/');
                    }}
                  >
                    {searchQuery.trim() ? 'Clear Search' : 'Start Chatting'}
                  </Button>
                }
              />
            ) : (
              <div className="border border-[#E5E7EB] dark:border-[#334155] rounded-[12px] divide-y divide-[#E5E7EB] dark:divide-[#334155] bg-white dark:bg-[#1E293B] overflow-hidden">
                {filtered.map((conv) => (
                  <div
                    key={conv.id}
                    className="flex items-center justify-between gap-3 px-3.5 sm:px-4 py-3 hover:bg-[#F7F7F7]/70 dark:hover:bg-[#334155]/40 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => navigate(`/chat/${conv.id}`)}
                      className="flex-1 min-w-0 min-h-[44px] flex flex-col justify-center text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176B58] rounded"
                    >
                      <p className="text-sm font-medium text-[#222222] dark:text-[#F8FAFC] truncate">
                        {conv.title}
                      </p>
                      <p className="mt-0.5 text-sm md:text-xs text-[#5C636A] dark:text-[#94A3B8] truncate">
                        {conv.lastMessagePreview || 'Open thread to continue planning'}
                      </p>
                    </button>
                    <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                      <span className="text-xs text-[#5C636A] dark:text-[#94A3B8] tabular-nums hidden sm:inline">
                        {conv.messageCount} messages
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        loading={deletingId === conv.id}
                        aria-label={`Delete ${conv.title}`}
                        onClick={() => void handleDelete(conv.id)}
                        leftIcon={<Trash2 className="w-3.5 h-3.5 text-[#5C636A] dark:text-[#94A3B8]" />}
                      >
                        <span className="hidden min-[380px]:inline">Delete</span>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
