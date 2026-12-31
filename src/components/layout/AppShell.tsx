import { ReactNode, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Bookmark,
  Briefcase,
  CalendarDays,
  Check,
  Compass,
  Edit2,
  Globe,
  HelpCircle,
  History,
  Home,
  Info,
  LifeBuoy,
  LogIn,
  LogOut,
  Mail,
  Map,
  Menu,
  MessageSquare,
  MoreVertical,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  QrCode,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  Star,
  Trash2,
  User as UserIcon,
  Wallet,
  X,
} from 'lucide-react';
import { ACCOUNT_MODULES, PRIMARY_MODULES } from '../../config/navigation';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage, LanguageCode } from '../../contexts/LanguageContext';
import {
  deleteConversation,
  updateConversationTitle,
} from '../../services/mongoService';
import { Conversation } from '../../types';
import { AuthModal } from '../auth/AuthModal';
import { BrandMark } from '../ui/BrandMark';
import { Button } from '../ui/Button';
import { ErrorBanner } from '../ui/ErrorState';
import { SkeletonBlock } from '../ui/LoadingState';
import { BackgroundSlideshow } from '../ui/BackgroundSlideshow';
import { ShareAppModal } from '../ui/ShareAppModal';

const MODULE_ICONS: Record<string, ReactNode> = {
  chat: <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />,
  history: <History className="w-4 h-4 shrink-0" aria-hidden="true" />,
  discover: <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />,
  trips: <Briefcase className="w-4 h-4 shrink-0" aria-hidden="true" />,
  saved: <Bookmark className="w-4 h-4 shrink-0" aria-hidden="true" />,
  planner: <Map className="w-4 h-4 shrink-0" aria-hidden="true" />,
  itinerary: <CalendarDays className="w-4 h-4 shrink-0" aria-hidden="true" />,
  budget: <Wallet className="w-4 h-4 shrink-0" aria-hidden="true" />,
  profile: <UserIcon className="w-4 h-4 shrink-0" aria-hidden="true" />,
  settings: <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />,
};

function getTimestampMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts) {
    const fn = (ts as { toMillis?: () => number }).toMillis;
    if (typeof fn === 'function') return fn.call(ts);
  }
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts === 'string' || typeof ts === 'number') {
    const ms = new Date(ts).getTime();
    return Number.isFinite(ms) ? ms : 0;
  }
  return Date.now();
}

interface GroupedConversations {
  today: Conversation[];
  yesterday: Conversation[];
  previous7Days: Conversation[];
  older: Conversation[];
}

function groupConversationsByDate(conversations: Conversation[]): GroupedConversations {
  const now = Date.now();
  const ONE_DAY = 24 * 60 * 60 * 1000;

  const groups: GroupedConversations = {
    today: [],
    yesterday: [],
    previous7Days: [],
    older: [],
  };

  for (const conv of conversations) {
    const time = getTimestampMillis(conv.updatedAt || conv.createdAt);
    const diff = now - time;

    if (diff <= ONE_DAY) {
      groups.today.push(conv);
    } else if (diff <= 2 * ONE_DAY) {
      groups.yesterday.push(conv);
    } else if (diff <= 7 * ONE_DAY) {
      groups.previous7Days.push(conv);
    } else {
      groups.older.push(conv);
    }
  }

  return groups;
}

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [chatSearch, setChatSearch] = useState('');
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [editingConvId, setEditingConvId] = useState<string | null>(null);
  const [editTitleValue, setEditTitleValue] = useState('');
  const [helpOpen, setHelpOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'login' | 'register'>('login');

  const location = useLocation();
  const navigate = useNavigate();
  const {
    user,
    isGuest,
    profile,
    authError,
    clearAuthError,
    signOut,
    conversations,
    conversationsLoading,
    refreshConversations,
  } = useAuth();

  const { language, setLanguage, t } = useLanguage();

  const isAdmin = Boolean(
    user && user.email && user.email.toLowerCase() === 'anuteli386@gmail.com',
  );

  const currentModule =
    location.pathname === '/admin'
      ? { id: 'admin', label: 'Admin Portal', path: '/admin', description: 'Administrator Console', stageStatus: 'ready' as const }
      : location.pathname === '/about'
        ? { id: 'about', label: 'About TourISTA AI', path: '/about', description: 'About TOURISTA AI', stageStatus: 'ready' as const }
        : location.pathname === '/feedback'
          ? { id: 'feedback', label: 'Ratings & Feedback', path: '/feedback', description: 'Ratings & Feedback', stageStatus: 'ready' as const }
          : [...PRIMARY_MODULES, ...ACCOUNT_MODULES].find((mod) =>
              mod.path === '/'
                ? location.pathname === '/' || location.pathname.startsWith('/chat')
                : location.pathname.startsWith(mod.path),
            ) ?? PRIMARY_MODULES[0];

  const handleNewChat = () => {
    setMobileOpen(false);
    navigate('/', { state: { resetChat: Date.now() } });
  };

  const handleRenameStart = (conv: Conversation) => {
    setEditingConvId(conv.id);
    setEditTitleValue(conv.title);
    setActiveMenuId(null);
  };

  const handleRenameSave = async (id: string) => {
    if (!editTitleValue.trim()) return;
    try {
      await updateConversationTitle(id, editTitleValue);
      await refreshConversations();
    } finally {
      setEditingConvId(null);
    }
  };

  const handleDeleteConv = async (id: string) => {
    setActiveMenuId(null);
    try {
      await deleteConversation(id);
      await refreshConversations();
      if (location.pathname === `/chat/${id}`) {
        navigate('/', { state: { resetChat: Date.now() }, replace: true });
      }
    } catch {
      // Delete error handled
    }
  };

  const filteredConversations = conversations.filter((c) => {
    const q = chatSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      c.title.toLowerCase().includes(q) ||
      (c.lastMessagePreview?.toLowerCase().includes(q) ?? false)
    );
  });

  const grouped = groupConversationsByDate(filteredConversations);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#F7F7F7]/92 dark:bg-[#090D16]/88 backdrop-blur-xl border-r border-[#E5E7EB]/80 dark:border-[#334155]/70 text-[#222222] dark:text-[#F8FAFC]">
      {/* Sidebar Header */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-[#E5E7EB] dark:border-[#334155] shrink-0">
        <NavLink
          to="/"
          onClick={() => setMobileOpen(false)}
          className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176B58] rounded-md"
        >
          <BrandMark size="sm" />
        </NavLink>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setDesktopCollapsed((prev) => !prev)}
            className="hidden lg:flex p-1.5 rounded-lg text-[#5C636A] dark:text-[#94A3B8] hover:text-[#222222] dark:hover:text-[#F8FAFC] hover:bg-white dark:hover:bg-[#1E293B] transition-colors"
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#5C636A] dark:text-[#94A3B8] hover:text-[#222222] dark:hover:text-[#F8FAFC] hover:bg-white dark:hover:bg-[#1E293B] transition-colors cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* New Chat Button */}
      <div className="p-3 shrink-0">
        <Button
          variant="primary"
          size="md"
          fullWidth
          leftIcon={<Plus className="w-4 h-4" />}
          onClick={handleNewChat}
        >
          {t('newChat')}
        </Button>
      </div>

      {/* Main Navigation & Search */}
      <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-6">
        <nav aria-label="Main Navigation" className="space-y-0.5">
          <p className="px-2.5 pb-1.5 text-xs font-medium text-[#5C636A] dark:text-[#94A3B8]">
            Main Menu
          </p>
          {PRIMARY_MODULES.map((mod) => {
            const isActive =
              mod.path === '/'
                ? location.pathname === '/' || location.pathname.startsWith('/chat')
                : location.pathname.startsWith(mod.path);
            const labelKey =
              mod.id === 'chat'
                ? 'newChat'
                : mod.id === 'history'
                  ? 'chatHistory'
                  : mod.id === 'discover'
                    ? 'explore'
                    : mod.id === 'trips'
                      ? 'myTrips'
                      : mod.id === 'saved'
                        ? 'savedPlaces'
                        : mod.id === 'planner'
                          ? 'travelPlanner'
                          : mod.id === 'itinerary'
                            ? 'itineraryGen'
                            : 'budgetPlanner';
            return (
              <NavLink
                key={mod.id}
                to={mod.path}
                state={mod.path === '/' ? { resetChat: Date.now() } : undefined}
                onClick={() => setMobileOpen(false)}
                className={[
                  'flex items-center gap-2.5 px-2.5 min-h-[44px] lg:min-h-0 lg:h-10 rounded-lg text-sm font-medium transition-colors duration-150 whitespace-nowrap',
                  isActive
                    ? 'bg-white dark:bg-[#1E293B] text-[#176B58] dark:text-emerald-400 border border-[#E5E7EB] dark:border-[#334155]'
                    : 'text-[#222222] dark:text-[#F8FAFC] hover:bg-white/70 dark:hover:bg-[#1E293B]/50 border border-transparent',
                ].join(' ')}
              >
                <span className={isActive ? 'text-[#176B58] dark:text-emerald-400' : 'text-[#5C636A] dark:text-[#94A3B8]'}>
                  {MODULE_ICONS[mod.id]}
                </span>
                <span className="truncate">{t(labelKey)}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Search Chats Input */}
        <div className="space-y-2">
          <div className="px-2.5">
            <p className="text-xs font-medium text-[#5C636A] dark:text-[#94A3B8]">{t('searchChats')}</p>
          </div>
          <div className="relative px-2.5">
            <Search className="w-4 h-4 lg:w-3.5 lg:h-3.5 text-[#5C636A] dark:text-[#94A3B8] absolute left-5 top-3 lg:top-2.5 pointer-events-none" />
            <input
              type="text"
              value={chatSearch}
              onChange={(e) => setChatSearch(e.target.value)}
              placeholder={t('searchChats')}
              className="w-full min-h-[44px] lg:min-h-0 bg-white dark:bg-[#1E293B] text-[#222222] dark:text-[#F8FAFC] text-base lg:text-xs pl-9 lg:pl-8 pr-3 py-2 border border-[#E5E7EB] dark:border-[#334155] rounded-lg focus:outline-none focus:border-[#176B58]"
            />
          </div>
        </div>

        {/* Conversation History Grouped by Date */}
        <div className="space-y-3">
          <div className="px-2.5 flex items-center justify-between">
            <p className="text-xs font-medium text-[#5C636A] dark:text-[#94A3B8]">{t('chatHistory')}</p>
            {user && conversations.length > 0 && (
              <span className="text-xs text-[#5C636A] dark:text-[#94A3B8] tabular-nums">
                {conversations.length}
              </span>
            )}
          </div>

          {!user ? (
            <div className="px-2.5 py-3 rounded-lg bg-white dark:bg-[#1E293B] border border-[#E5E7EB] dark:border-[#334155] space-y-2.5">
              <p className="text-xs text-[#5C636A] dark:text-[#94A3B8] leading-relaxed">
                Sign in to save your trip chats and history.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  className="w-full min-w-0 px-2"
                  onClick={() => {
                    setAuthModalTab('login');
                    setAuthModalOpen(true);
                  }}
                >
                  {t('signIn')}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full min-w-0 px-2"
                  onClick={() => {
                    setAuthModalTab('register');
                    setAuthModalOpen(true);
                  }}
                >
                  {t('register')}
                </Button>
              </div>
            </div>
          ) : conversationsLoading ? (
            <div className="px-2.5 py-2">
              <SkeletonBlock lines={3} />
            </div>
          ) : filteredConversations.length === 0 ? (
            <p className="px-2.5 py-2 text-xs text-[#5C636A] dark:text-[#94A3B8]">
              No conversations found.
            </p>
          ) : (
            <div className="space-y-4">
              {(
                [
                  { label: 'Today', items: grouped.today },
                  { label: 'Yesterday', items: grouped.yesterday },
                  { label: 'Previous 7 Days', items: grouped.previous7Days },
                  { label: 'Older Conversations', items: grouped.older },
                ] as const
              ).map(
                (group) =>
                  group.items.length > 0 && (
                    <div key={group.label} className="space-y-1">
                      <p className="px-2.5 text-[11px] font-semibold text-[#5C636A] dark:text-[#94A3B8] uppercase tracking-wider">
                        {group.label}
                      </p>
                      <ul className="space-y-0.5">
                        {group.items.map((conv) => {
                          const convPath = `/chat/${conv.id}`;
                          const active = location.pathname === convPath;
                          const isEditing = editingConvId === conv.id;

                          return (
                            <li key={conv.id} className="group relative">
                              {isEditing ? (
                                <div className="px-2.5 py-1">
                                  <input
                                    type="text"
                                    value={editTitleValue}
                                    onChange={(e) =>
                                      setEditTitleValue(e.target.value)
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter')
                                        void handleRenameSave(conv.id);
                                      if (e.key === 'Escape')
                                        setEditingConvId(null);
                                    }}
                                    autoFocus
                                    className="w-full min-h-[44px] lg:min-h-0 bg-white dark:bg-[#1E293B] text-base lg:text-xs px-2 py-1 border border-[#176B58] rounded text-[#222222] dark:text-[#F8FAFC]"
                                  />
                                </div>
                              ) : (
                                <div
                                  className={[
                                    'flex items-center justify-between gap-2 pl-2.5 pr-1.5 min-h-[44px] lg:min-h-0 lg:h-9 rounded-lg text-sm lg:text-xs transition-colors',
                                    active
                                      ? 'bg-white dark:bg-[#1E293B] text-[#176B58] dark:text-emerald-400 font-medium border border-[#E5E7EB] dark:border-[#334155]'
                                      : 'text-[#222222] dark:text-[#F8FAFC] hover:bg-white/70 dark:hover:bg-[#1E293B]/50 border border-transparent',
                                  ].join(' ')}
                                >
                                  <NavLink
                                    to={convPath}
                                    onClick={() => setMobileOpen(false)}
                                    className="truncate flex-1 py-2 lg:py-0"
                                  >
                                    {conv.title}
                                  </NavLink>

                                  <div className="relative">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        setActiveMenuId(
                                          activeMenuId === conv.id ? null : conv.id,
                                        );
                                      }}
                                      aria-label={`Options for ${conv.title}`}
                                      className="min-w-[36px] min-h-[36px] lg:min-w-0 lg:min-h-0 p-1 flex items-center justify-center rounded text-[#5C636A] dark:text-[#94A3B8] opacity-70 lg:opacity-0 lg:group-hover:opacity-100 focus-visible:opacity-100 hover:text-[#222222] dark:hover:text-[#F8FAFC]"
                                    >
                                      <MoreVertical className="w-4 h-4 lg:w-3.5 lg:h-3.5" />
                                    </button>

                                    {activeMenuId === conv.id && (
                                      <div className="absolute right-0 top-full mt-1 w-32 bg-white dark:bg-[#1E293B] border border-[#E5E7EB] dark:border-[#334155] rounded-lg shadow-lg py-1 z-20">
                                        <button
                                          type="button"
                                          onClick={() => handleRenameStart(conv)}
                                          className="w-full text-left px-3 py-1.5 text-xs text-[#222222] dark:text-[#F8FAFC] hover:bg-[#F7F7F7] dark:hover:bg-[#334155] flex items-center gap-2"
                                        >
                                          <Edit2 className="w-3 h-3 text-[#5C636A]" />
                                          <span>Rename</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => void handleDeleteConv(conv.id)}
                                          className="w-full text-left px-3 py-1.5 text-xs text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center gap-2"
                                        >
                                          <Trash2 className="w-3 h-3 text-[#DC2626]" />
                                          <span>Delete</span>
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ),
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom User Section */}
      <div className="p-3 border-t border-[#E5E7EB] dark:border-[#334155] space-y-2 shrink-0 bg-[#F7F7F7] dark:bg-[#090D16] pb-safe">
        <div className="space-y-0.5 pb-2 border-b border-[#E5E7EB] dark:border-[#334155]">
          {ACCOUNT_MODULES.map((mod) => {
            const isActive = location.pathname.startsWith(mod.path);
            const labelKey = mod.id === 'profile' ? 'userProfile' : 'settings';
            return (
              <NavLink
                key={mod.id}
                to={mod.path}
                onClick={() => setMobileOpen(false)}
                className={[
                  'flex items-center gap-2.5 px-2.5 min-h-[44px] lg:min-h-0 lg:h-9 rounded-lg text-sm font-medium transition-colors whitespace-nowrap',
                  isActive
                    ? 'bg-white dark:bg-[#1E293B] text-[#176B58] dark:text-emerald-400 border border-[#E5E7EB] dark:border-[#334155]'
                    : 'text-[#222222] dark:text-[#F8FAFC] hover:bg-white/70 dark:hover:bg-[#1E293B]/50 border border-transparent',
                ].join(' ')}
              >
                <span className={isActive ? 'text-[#176B58] dark:text-emerald-400' : 'text-[#5C636A] dark:text-[#94A3B8]'}>
                  {MODULE_ICONS[mod.id]}
                </span>
                <span className="truncate">{t(labelKey)}</span>
              </NavLink>
            );
          })}

          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              setShareOpen(true);
            }}
            className="w-full flex items-center gap-2.5 px-2.5 min-h-[44px] lg:min-h-0 lg:h-9 rounded-lg text-sm font-medium text-[#222222] dark:text-[#F8FAFC] hover:bg-white/70 dark:hover:bg-[#1E293B]/50 border border-transparent transition-colors whitespace-nowrap cursor-pointer"
          >
            <Share2 className="w-4 h-4 shrink-0 text-[#5C636A] dark:text-[#94A3B8]" aria-hidden="true" />
            <span className="truncate">Share App</span>
          </button>

          <NavLink
            to="/about"
            onClick={() => setMobileOpen(false)}
            className={[
              'flex items-center gap-2.5 px-2.5 min-h-[44px] lg:min-h-0 lg:h-9 rounded-lg text-sm font-medium transition-colors whitespace-nowrap',
              location.pathname === '/about'
                ? 'bg-white dark:bg-[#1E293B] text-[#176B58] dark:text-emerald-400 border border-[#E5E7EB] dark:border-[#334155]'
                : 'text-[#222222] dark:text-[#F8FAFC] hover:bg-white/70 dark:hover:bg-[#1E293B]/50 border border-transparent',
            ].join(' ')}
          >
            <Info
              className={`w-4 h-4 shrink-0 ${
                location.pathname === '/about'
                  ? 'text-[#176B58] dark:text-emerald-400'
                  : 'text-[#5C636A] dark:text-[#94A3B8]'
              }`}
              aria-hidden="true"
            />
            <span className="truncate">About TourISTA AI</span>
          </NavLink>

          <NavLink
            to="/feedback"
            onClick={() => setMobileOpen(false)}
            className={[
              'flex items-center gap-2.5 px-2.5 min-h-[44px] lg:min-h-0 lg:h-9 rounded-lg text-sm font-medium transition-colors whitespace-nowrap',
              location.pathname === '/feedback'
                ? 'bg-white dark:bg-[#1E293B] text-[#176B58] dark:text-emerald-400 border border-[#E5E7EB] dark:border-[#334155]'
                : 'text-[#222222] dark:text-[#F8FAFC] hover:bg-white/70 dark:hover:bg-[#1E293B]/50 border border-transparent',
            ].join(' ')}
          >
            <Star
              className={`w-4 h-4 shrink-0 ${
                location.pathname === '/feedback'
                  ? 'text-[#176B58] dark:text-emerald-400'
                  : 'text-[#5C636A] dark:text-[#94A3B8]'
              }`}
              aria-hidden="true"
            />
            <span className="truncate">Ratings &amp; Feedback</span>
          </NavLink>

          <NavLink
            to="/support"
            onClick={() => setMobileOpen(false)}
            className={[
              'flex items-center gap-2.5 px-2.5 min-h-[44px] lg:min-h-0 lg:h-9 rounded-lg text-sm font-medium transition-colors whitespace-nowrap',
              location.pathname === '/support'
                ? 'bg-white dark:bg-[#1E293B] text-[#176B58] dark:text-emerald-400 border border-[#E5E7EB] dark:border-[#334155]'
                : 'text-[#222222] dark:text-[#F8FAFC] hover:bg-white/70 dark:hover:bg-[#1E293B]/50 border border-transparent',
            ].join(' ')}
          >
            <LifeBuoy
              className={`w-4 h-4 shrink-0 ${
                location.pathname === '/support'
                  ? 'text-[#176B58] dark:text-emerald-400'
                  : 'text-[#5C636A] dark:text-[#94A3B8]'
              }`}
              aria-hidden="true"
            />
            <span className="truncate">Support &amp; Help</span>
          </NavLink>

          <NavLink
            to="/contact"
            onClick={() => setMobileOpen(false)}
            className={[
              'flex items-center gap-2.5 px-2.5 min-h-[44px] lg:min-h-0 lg:h-9 rounded-lg text-sm font-medium transition-colors whitespace-nowrap',
              location.pathname === '/contact'
                ? 'bg-white dark:bg-[#1E293B] text-[#176B58] dark:text-emerald-400 border border-[#E5E7EB] dark:border-[#334155]'
                : 'text-[#222222] dark:text-[#F8FAFC] hover:bg-white/70 dark:hover:bg-[#1E293B]/50 border border-transparent',
            ].join(' ')}
          >
            <Mail
              className={`w-4 h-4 shrink-0 ${
                location.pathname === '/contact'
                  ? 'text-[#176B58] dark:text-emerald-400'
                  : 'text-[#5C636A] dark:text-[#94A3B8]'
              }`}
              aria-hidden="true"
            />
            <span className="truncate">Contact Us</span>
          </NavLink>

          {isAdmin && (
            <NavLink
              to="/admin"
              onClick={() => setMobileOpen(false)}
              className={[
                'flex items-center gap-2.5 px-2.5 min-h-[44px] lg:min-h-0 lg:h-9 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap mt-1',
                location.pathname === '/admin'
                  ? 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800'
                  : 'text-purple-700 dark:text-purple-300 hover:bg-purple-50 dark:hover:bg-purple-950/30 border border-transparent',
              ].join(' ')}
            >
              <ShieldCheck className="w-4 h-4 shrink-0 text-purple-600 dark:text-purple-400" />
              <span className="truncate">Admin Portal</span>
            </NavLink>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 px-1 pt-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-8 h-8 rounded-full bg-[#176B58] text-white font-semibold text-xs flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              {(profile?.displayName || user?.displayName || user?.email || 'T')
                .slice(0, 2)
                .toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#222222] dark:text-[#F8FAFC] truncate">
                {profile?.displayName || user?.displayName || 'Traveler'}
              </p>
              <p className="text-[11px] text-[#5C636A] dark:text-[#94A3B8] truncate">
                {user?.email || 'Guest Explorer'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                setHelpOpen(true);
              }}
              className="min-w-[44px] min-h-[44px] lg:min-w-0 lg:min-h-0 p-1.5 flex items-center justify-center rounded-lg text-[#5C636A] dark:text-[#94A3B8] hover:text-[#222222] dark:hover:text-[#F8FAFC] hover:bg-white dark:hover:bg-[#1E293B] transition-colors cursor-pointer"
              aria-label="Help and support"
              title="Help & Support"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            {user ? (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  void signOut();
                }}
                className="hidden lg:flex p-1.5 rounded-lg text-[#5C636A] dark:text-[#94A3B8] hover:text-[#DC2626] dark:hover:text-[#EF4444] hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                aria-label="Logout"
                title="Log out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            ) : isGuest ? (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  setAuthModalTab('login');
                  setAuthModalOpen(true);
                }}
                className="hidden lg:flex p-1.5 rounded-lg text-[#176B58] dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition-colors cursor-pointer"
                aria-label="Sign In"
                title="Sign in"
              >
                <LogIn className="w-4 h-4" />
              </button>
            ) : null}
          </div>
        </div>

        {/* Prominent Mobile/Tablet Drawer Sign Out / Sign In Action */}
        <div className="lg:hidden pt-1">
          {user ? (
            <Button
              variant="secondary"
              size="md"
              fullWidth
              leftIcon={<LogOut className="w-4 h-4 text-[#DC2626]" />}
              onClick={() => {
                setMobileOpen(false);
                void signOut();
              }}
            >
              {t('signOut') || 'Sign Out'}
            </Button>
          ) : (
            <Button
              variant="primary"
              size="md"
              fullWidth
              leftIcon={<LogIn className="w-4 h-4" />}
              onClick={() => {
                setMobileOpen(false);
                setAuthModalTab('login');
                setAuthModalOpen(true);
              }}
            >
              {t('signIn') || 'Sign In'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );

  const isChatRoute =
    location.pathname === '/' || location.pathname.startsWith('/chat');

  const bottomNavItems = [
    {
      id: 'home',
      label: 'Home',
      path: '/',
      active: location.pathname === '/' || location.pathname.startsWith('/chat'),
      icon: <Home className="w-5 h-5" aria-hidden="true" />,
      onClick: () => handleNewChat(),
    },
    {
      id: 'explore',
      label: 'Explore',
      path: '/discover',
      active: location.pathname.startsWith('/discover'),
      icon: <Compass className="w-5 h-5" aria-hidden="true" />,
      onClick: () => navigate('/discover'),
    },
    {
      id: 'trips',
      label: 'My Trips',
      path: '/trips',
      active: location.pathname.startsWith('/trips'),
      icon: <Briefcase className="w-5 h-5" aria-hidden="true" />,
      onClick: () => navigate('/trips'),
    },
    {
      id: 'saved',
      label: 'Saved',
      path: '/saved-places',
      active: location.pathname.startsWith('/saved-places'),
      icon: <Bookmark className="w-5 h-5" aria-hidden="true" />,
      onClick: () => navigate('/saved-places'),
    },
    {
      id: 'profile',
      label: 'Profile',
      path: '/profile',
      active: location.pathname.startsWith('/profile'),
      icon: <UserIcon className="w-5 h-5" aria-hidden="true" />,
      onClick: () => navigate('/profile'),
    },
  ];

  return (
    <div className="min-h-screen min-h-[100dvh] h-[100dvh] flex bg-[#0B1615] text-[#222222] dark:text-[#F8FAFC] overflow-hidden relative">
      <BackgroundSlideshow showCaption={isChatRoute} overlayStrength="chat" />
      {/* Desktop Sidebar */}
      <aside
        className={[
          'hidden lg:block shrink-0 transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] overflow-hidden relative z-10',
          desktopCollapsed ? 'w-0' : 'w-[264px]',
        ].join(' ')}
      >
        <div className="w-[264px] h-full">{sidebarContent}</div>
      </aside>

      {/* Mobile & Tablet Slide-in Left Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-[#0B1615]/60 backdrop-blur-xs"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-[290px] max-w-[85vw] h-full shadow-2xl"
              aria-label="Navigation Drawer"
            >
              {sidebarContent}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div
        className={[
          'flex-1 flex flex-col min-w-0 h-full relative z-10 transition-colors pb-[calc(60px+env(safe-area-inset-bottom,0px))] md:pb-0',
          isChatRoute
            ? 'bg-transparent'
            : 'bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md',
        ].join(' ')}
      >
        {/* Mobile Header (< 768px): ONLY Hamburger, TOURISTA AI Title, and Language Selector */}
        <header
          className={[
            'md:hidden h-14 px-2.5 pt-safe border-b flex items-center justify-between gap-2 shrink-0 backdrop-blur-xl transition-colors',
            isChatRoute
              ? 'bg-white/88 dark:bg-[#0F172A]/82 border-white/30 dark:border-white/10'
              : 'bg-white/95 dark:bg-[#0F172A]/95 border-[#E5E7EB]/80 dark:border-[#334155]/80',
          ].join(' ')}
        >
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#222222] dark:text-[#F8FAFC] hover:bg-black/5 dark:hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={handleNewChat}
            className="min-h-[44px] flex items-center justify-center min-w-0 px-1 cursor-pointer"
            aria-label="TOURISTA AI Home"
          >
            <span className="font-bold text-base tracking-tight text-[#182220] dark:text-[#F8FAFC] truncate">
              TOURISTA AI
            </span>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              aria-label="Share App QR Code"
              title="Share App / QR Code"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg bg-[#F7F7F7] dark:bg-[#1E293B] border border-[#E5E7EB] dark:border-[#334155] text-[#176B58] dark:text-emerald-400 hover:bg-neutral-200/70 dark:hover:bg-[#334155]/60 transition-colors cursor-pointer shrink-0"
            >
              <QrCode className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1 bg-[#F7F7F7] dark:bg-[#1E293B] border border-[#E5E7EB] dark:border-[#334155] rounded-lg px-2 min-h-[44px] text-xs font-medium text-[#222222] dark:text-[#F8FAFC] shrink-0">
              <Globe className="w-3.5 h-3.5 text-[#176B58] dark:text-emerald-400 shrink-0" />
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                aria-label="Select language"
                className="bg-transparent text-xs text-[#222222] dark:text-[#F8FAFC] focus:outline-none cursor-pointer py-1"
              >
                <option value="en" className="bg-white dark:bg-[#1E293B]">EN</option>
                <option value="kn" className="bg-white dark:bg-[#1E293B]">ಕನ್ನಡ</option>
                <option value="hi" className="bg-white dark:bg-[#1E293B]">हिन्दी</option>
              </select>
            </div>
          </div>
        </header>

        {/* Tablet & Desktop Header (768px+): Preserved Exact Desktop Layout */}
        <header
          className={[
            'hidden md:flex h-14 px-4 lg:px-6 border-b items-center justify-between gap-4 shrink-0 backdrop-blur-xl transition-colors',
            isChatRoute
              ? 'bg-white/80 dark:bg-[#0F172A]/75 border-white/30 dark:border-white/10'
              : 'bg-white/90 dark:bg-[#0F172A]/90 border-[#E5E7EB]/80 dark:border-[#334155]/80',
          ].join(' ')}
        >
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                navigate('/', { state: { resetChat: Date.now() }, replace: true });
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors shrink-0 cursor-pointer"
              aria-label="Go back"
              title="Go back"
            >
              <ArrowLeft className="w-4 h-4 text-[#176B58] dark:text-emerald-400" />
              <span className="hidden sm:inline">Back</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-[#5C636A] dark:text-[#94A3B8] hover:text-[#222222] dark:hover:text-[#F8FAFC] hover:bg-[#F7F7F7] dark:hover:bg-[#1E293B] transition-colors cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            {desktopCollapsed && (
              <button
                type="button"
                onClick={() => setDesktopCollapsed(false)}
                className="hidden lg:inline-flex p-2 rounded-lg text-[#5C636A] dark:text-[#94A3B8] hover:text-[#222222] dark:hover:text-[#F8FAFC] hover:bg-[#F7F7F7] dark:hover:bg-[#1E293B] transition-colors"
                aria-label="Expand sidebar"
                title="Expand sidebar"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            )}

            <div className="flex items-center gap-2 min-w-0 text-sm">
              <span className="font-medium text-[#222222] dark:text-[#F8FAFC] truncate">
                {currentModule.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Language Selector & Share QR */}
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              aria-label="Share App QR Code"
              title="Share App / QR Code"
              className="p-1.5 rounded-lg bg-[#F7F7F7] dark:bg-[#1E293B] border border-[#E5E7EB] dark:border-[#334155] text-[#176B58] dark:text-emerald-400 hover:bg-neutral-200/70 dark:hover:bg-[#334155]/60 transition-colors cursor-pointer shrink-0"
            >
              <QrCode className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5 bg-[#F7F7F7] dark:bg-[#1E293B] border border-[#E5E7EB] dark:border-[#334155] rounded-lg px-2.5 py-1 text-xs font-medium text-[#222222] dark:text-[#F8FAFC]">
              <Globe className="w-3.5 h-3.5 text-[#176B58] dark:text-emerald-400 shrink-0" />
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                aria-label="Select language"
                className="bg-transparent text-xs text-[#222222] dark:text-[#F8FAFC] focus:outline-none cursor-pointer"
              >
                <option value="en" className="bg-white dark:bg-[#1E293B]">English</option>
                <option value="kn" className="bg-white dark:bg-[#1E293B]">ಕನ್ನಡ</option>
                <option value="hi" className="bg-white dark:bg-[#1E293B]">हिन्दी</option>
              </select>
            </div>

            {user ? (
              <div className="flex items-center gap-2">
                {isAdmin && (
                  <NavLink
                    to="/admin"
                    className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 hover:bg-purple-200 dark:hover:bg-purple-900/60 transition-colors"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Admin Portal</span>
                  </NavLink>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<Plus className="w-3.5 h-3.5" />}
                  onClick={handleNewChat}
                >
                  {t('newChat')}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<LogOut className="w-3.5 h-3.5 text-[#DC2626]" />}
                  onClick={() => void signOut()}
                  title="Sign out of TOURISTA AI"
                >
                  {t('signOut') || 'Logout'}
                </Button>
              </div>
            ) : isGuest ? (
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<Plus className="w-3.5 h-3.5" />}
                  onClick={handleNewChat}
                >
                  {t('newChat')}
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<LogIn className="w-3.5 h-3.5" />}
                  onClick={() => {
                    setAuthModalTab('login');
                    setAuthModalOpen(true);
                  }}
                >
                  {t('signIn')}
                </Button>
              </div>
            ) : null}
          </div>
        </header>

        {authError && (
          <div className="px-4 lg:px-6 pt-3 shrink-0">
            <ErrorBanner
              title="Authentication notice"
              message={authError}
              onDismiss={clearAuthError}
            />
          </div>
        )}

        <main className="flex-1 min-h-0 overflow-hidden flex flex-col bg-transparent">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="flex-1 min-h-0 flex flex-col"
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Fixed Mobile Bottom Navigation Bar (< 768px) */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-xl border-t border-[#E5E7EB] dark:border-[#334155] pb-safe shadow-[0_-4px_20px_rgba(0,0,0,0.08)]"
      >
        <div className="grid grid-cols-5 h-[58px]">
          {bottomNavItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-current={item.active ? 'page' : undefined}
              className={[
                'flex flex-col items-center justify-center gap-0.5 min-h-[44px] px-1 transition-colors cursor-pointer relative',
                item.active
                  ? 'text-[#176B58] dark:text-emerald-400 font-semibold'
                  : 'text-[#5C636A] dark:text-[#94A3B8] hover:text-[#222222] dark:hover:text-[#F8FAFC] font-medium',
              ].join(' ')}
            >
              {item.active && (
                <span
                  className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-[#176B58] dark:bg-emerald-400"
                  aria-hidden="true"
                />
              )}
              {item.icon}
              <span className="text-[11px] leading-tight truncate max-w-full">
                {item.label}
              </span>
            </button>
          ))}
        </div>
      </nav>

      {/* Auth Modal */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        defaultTab={authModalTab}
      />

      {/* Share App / QR Code Modal */}
      <ShareAppModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
      />

      {/* Help Modal */}
      {helpOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#222222]/40">
          <div className="bg-white dark:bg-[#1E293B] text-[#222222] dark:text-[#F8FAFC] border border-[#E5E7EB] dark:border-[#334155] rounded-[14px] max-w-md w-full p-6 space-y-4 shadow-xl">
            <h2 className="text-lg font-semibold">
              TOURISTA AI Support & Help
            </h2>
            <p className="text-sm text-[#5C636A] dark:text-[#94A3B8] leading-relaxed">
              TOURISTA AI is your personal conversational travel companion. Ask for destination insights, itineraries, budget planning, or saved recommendations at any time.
            </p>
            <div className="pt-2 flex justify-end">
              <Button variant="primary" size="md" onClick={() => setHelpOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
