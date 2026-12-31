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
    <div className="flex-1 overflow-y-auto px-4 lg:px-8 py-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-[#222222]">
              Chat History
            </h1>
            <p className="mt-1 text-sm text-[#5C636A]">
              Revisit, search, and manage your saved travel planning conversations.
            </p>
          </div>
          <Button
            variant="primary"
            size="md"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={() => navigate('/')}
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
                className="w-4 h-4 text-[#5C636A] absolute left-3.5 top-3 pointer-events-none"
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
              <div className="border border-[#E5E7EB] rounded-[12px] p-5 bg-white">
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
              <div className="border border-[#E5E7EB] rounded-[12px] divide-y divide-[#E5E7EB] bg-white overflow-hidden">
                {filtered.map((conv) => (
                  <div
                    key={conv.id}
                    className="flex items-center justify-between gap-4 px-4 py-3.5 hover:bg-[#F7F7F7]/70 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => navigate(`/chat/${conv.id}`)}
                      className="flex-1 min-w-0 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176B58] rounded"
                    >
                      <p className="text-sm font-medium text-[#222222] truncate">
                        {conv.title}
                      </p>
                      <p className="mt-0.5 text-xs text-[#5C636A] truncate">
                        {conv.lastMessagePreview || 'Open thread to continue planning'}
                      </p>
                    </button>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs text-[#5C636A] tabular-nums hidden sm:inline">
                        {conv.messageCount} messages
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        loading={deletingId === conv.id}
                        aria-label={`Delete ${conv.title}`}
                        onClick={() => void handleDelete(conv.id)}
                        leftIcon={<Trash2 className="w-3.5 h-3.5 text-[#5C636A]" />}
                      >
                        Delete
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
