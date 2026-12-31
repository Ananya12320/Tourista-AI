import { useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  AlertTriangle,
  Ban,
  CheckCircle,
  Clock,
  Database,
  Mail,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UploadCloud,
  UserCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  PineconeStatusResponse,
  adminDeleteUserData,
  adminGetPineconeStatus,
  adminListAllUsers,
  adminRunCheckpoints,
  adminSetUserBlockStatus,
  adminSyncPlacesToPinecone,
} from '../services/mongoService';
import { AdminCheckpointItem, UserProfile } from '../types';
import { Button } from '../components/ui/Button';
import { ErrorBanner } from '../components/ui/ErrorState';
import { PageLoader, SkeletonBlock } from '../components/ui/LoadingState';

export const ADMIN_EMAIL = 'anuteli386@gmail.com';

function formatTimestamp(ts: unknown): string {
  if (!ts) return 'Unknown';
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts) {
    const fn = (ts as { toDate?: () => Date }).toDate;
    if (typeof fn === 'function') {
      return fn.call(ts).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    }
  }
  if (ts instanceof Date) {
    return ts.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }
  if (typeof ts === 'string' || typeof ts === 'number') {
    const parsed = new Date(ts);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    }
  }
  return 'Recent';
}

export function AdminPage() {
  const { user, authReady } = useAuth();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'blocked'>('all');
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [userToDelete, setUserToDelete] = useState<UserProfile | null>(null);
  const [pineconeStatus, setPineconeStatus] = useState<PineconeStatusResponse | null>(null);
  const [pineconeLoading, setPineconeLoading] = useState(true);
  const [syncingPinecone, setSyncingPinecone] = useState(false);
  const [checkpoints, setCheckpoints] = useState<AdminCheckpointItem[]>([]);
  const [runningCheckpoints, setRunningCheckpoints] = useState(false);

  const isAdmin = Boolean(
    user && user.email && user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase(),
  );

  const fetchPineconeStatus = async () => {
    setPineconeLoading(true);
    try {
      const status = await adminGetPineconeStatus();
      setPineconeStatus(status);
    } catch {
      setPineconeStatus(null);
    } finally {
      setPineconeLoading(false);
    }
  };

  const fetchUsers = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [list] = await Promise.all([
        adminListAllUsers(),
        fetchPineconeStatus(),
      ]);
      setUsers(list);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load user accounts. Please check your admin permissions.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      void fetchUsers();
    }
  }, [isAdmin]);

  const handleSyncPinecone = async () => {
    setSyncingPinecone(true);
    setError(null);
    setNotice(null);
    try {
      const result = await adminSyncPlacesToPinecone();
      setNotice(result.message || `Synced ${result.syncedCount} places`);
      await fetchPineconeStatus();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to sync MongoDB places to Pinecone.',
      );
    } finally {
      setSyncingPinecone(false);
    }
  };

  const handleRunCheckpoints = async () => {
    setRunningCheckpoints(true);
    setError(null);
    try {
      const res = await adminRunCheckpoints();
      setCheckpoints(res.checkpoints || []);
      setNotice('Completed feature checkpoints verification.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to run feature checkpoints.',
      );
    } finally {
      setRunningCheckpoints(false);
    }
  };

  // Strict route barrier: if not logged in or not admin, bounce immediately
  if (!authReady) {
    return <PageLoader label="Checking administrator credentials..." />;
  }

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  const handleToggleBlock = async (targetUser: UserProfile) => {
    if (targetUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
      alert('The primary administrator cannot be blocked.');
      return;
    }

    const nextStatus = !targetUser.isBlocked;
    setActionLoadingId(targetUser.uid);
    setError(null);
    setNotice(null);
    try {
      await adminSetUserBlockStatus(targetUser.uid, nextStatus);
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === targetUser.uid ? { ...u, isBlocked: nextStatus } : u,
        ),
      );
      setNotice(
        `User ${targetUser.displayName || targetUser.email} has been ${
          nextStatus ? 'blocked' : 'unblocked'
        } successfully.`,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to update user block status.',
      );
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!userToDelete) return;
    if (userToDelete.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
      alert('The primary administrator account cannot be deleted.');
      setUserToDelete(null);
      return;
    }

    const targetUid = userToDelete.uid;
    const targetLabel = userToDelete.displayName || userToDelete.email || targetUid;
    setActionLoadingId(targetUid);
    setError(null);
    setNotice(null);
    try {
      await adminDeleteUserData(targetUid);
      setUsers((prev) => prev.filter((u) => u.uid !== targetUid));
      setNotice(`All user data for ${targetLabel} was deleted successfully.`);
      setUserToDelete(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to delete user account data.',
      );
    } finally {
      setActionLoadingId(null);
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = search.trim().toLowerCase();
    const matchQuery =
      !q ||
      u.displayName.toLowerCase().includes(q) ||
      (u.email?.toLowerCase().includes(q) ?? false) ||
      u.uid.toLowerCase().includes(q);

    const matchStatus =
      filterStatus === 'all'
        ? true
        : filterStatus === 'blocked'
          ? u.isBlocked === true
          : u.isBlocked !== true;

    return matchQuery && matchStatus;
  });

  const totalUsers = users.length;
  const blockedUsers = users.filter((u) => u.isBlocked === true).length;
  const activeUsers = totalUsers - blockedUsers;

  return (
    <div className="flex-1 overflow-y-auto px-4 lg:px-8 py-6 sm:py-8 bg-neutral-50/50 dark:bg-[#0F172A] text-[#222222] dark:text-[#F8FAFC]">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-neutral-200 dark:border-neutral-800">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#176B58]/10 dark:bg-[#176B58]/25 text-[#176B58] dark:text-emerald-400 mb-2">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Private Administrator Console</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#222222] dark:text-neutral-100">
              Admin Portal
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#5C636A] dark:text-neutral-400">
              Manage registered users, monitor registrations, control account access, and delete records.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />}
              onClick={() => void fetchUsers(true)}
              disabled={refreshing || loading}
            >
              Refresh Data
            </Button>
          </div>
        </div>

        {/* Notices */}
        {error && (
          <ErrorBanner
            title="Administrator Notice"
            message={error}
            onDismiss={() => setError(null)}
          />
        )}

        {notice && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-50 dark:bg-emerald-950/30 p-3.5 text-xs text-emerald-800 dark:text-emerald-300 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{notice}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-emerald-800 dark:text-emerald-300 hover:opacity-75 font-semibold text-xs cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* KPI Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-[#1E293B] border border-neutral-200 dark:border-neutral-800 rounded-2xl p-5 shadow-2xs space-y-1">
            <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400">
              <span className="text-xs font-medium">Total Registered Users</span>
              <Users className="w-4 h-4 text-[#176B58] dark:text-emerald-400" />
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-[#222222] dark:text-neutral-100 tabular-nums">
              {loading ? '...' : totalUsers}
            </p>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
              Accounts in MongoDB Atlas
            </p>
          </div>

          <div className="bg-white dark:bg-[#1E293B] border border-neutral-200 dark:border-neutral-800 rounded-2xl p-5 shadow-2xs space-y-1">
            <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400">
              <span className="text-xs font-medium">Active Accounts</span>
              <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {loading ? '...' : activeUsers}
            </p>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
              Normal operating status
            </p>
          </div>

          <div className="bg-white dark:bg-[#1E293B] border border-neutral-200 dark:border-neutral-800 rounded-2xl p-5 shadow-2xs space-y-1">
            <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400">
              <span className="text-xs font-medium">Blocked Accounts</span>
              <Ban className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
              {loading ? '...' : blockedUsers}
            </p>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
              Restricted by administrator
            </p>
          </div>
        </div>

        {/* Pinecone Vector Index Status & Sync */}
        <div className="bg-white dark:bg-[#1E293B] border border-neutral-200 dark:border-neutral-800 rounded-2xl p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#222222] dark:text-neutral-100">
                <Database className="w-4 h-4 text-[#176B58] dark:text-emerald-400" />
                <span>Pinecone Vector Search</span>
              </div>
              {pineconeLoading ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300">
                  Checking connection...
                </span>
              ) : pineconeStatus?.ok ? (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400">
                  <CheckCircle className="w-3 h-3" />
                  Pinecone Connected
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="w-3 h-3" />
                  {pineconeStatus?.status === 'unconfigured'
                    ? 'Pinecone Not Configured'
                    : 'Pinecone Disconnected'}
                </span>
              )}
            </div>

            <p className="text-xs text-[#5C636A] dark:text-neutral-400">
              {pineconeLoading ? (
                'Checking Pinecone index status and MongoDB places catalog...'
              ) : pineconeStatus?.ok ? (
                <>
                  Index <span className="font-mono font-medium">{pineconeStatus.indexName}</span>
                  {pineconeStatus.dimension ? ` (${pineconeStatus.dimension}d` : ''}
                  {pineconeStatus.metric ? ` · ${pineconeStatus.metric})` : pineconeStatus.dimension ? ')' : ''}
                  {' · '}
                  {pineconeStatus.totalRecordCount ?? 0} vectors indexed ·{' '}
                  {pineconeStatus.mongoPlacesCount} places in MongoDB
                </>
              ) : (
                pineconeStatus?.error ||
                'Add PINECONE_API_KEY and PINECONE_INDEX in Settings > Secrets. Chat continues using MongoDB fallback search.'
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="primary"
              size="sm"
              loading={syncingPinecone}
              disabled={syncingPinecone || pineconeLoading}
              leftIcon={<UploadCloud className="w-4 h-4" />}
              onClick={() => void handleSyncPinecone()}
            >
              Sync MongoDB to Pinecone
            </Button>
          </div>
        </div>

        {/* Feature Checkpoints Verification */}
        <div className="bg-white dark:bg-[#1E293B] border border-neutral-200 dark:border-neutral-800 rounded-2xl p-5 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#222222] dark:text-neutral-100">
                <ShieldCheck className="w-4 h-4 text-[#176B58] dark:text-emerald-400" />
                <span>Feature Checkpoints Verification</span>
              </div>
              <p className="text-xs text-[#5C636A] dark:text-neutral-400">
                Run live server checks for Photo-to-Place, Hidden Gems &amp; Crowd Level, and Weather-Aware Replanning.
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              loading={runningCheckpoints}
              disabled={runningCheckpoints}
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${runningCheckpoints ? 'animate-spin' : ''}`} />}
              onClick={() => void handleRunCheckpoints()}
              className="w-full sm:w-auto shrink-0"
            >
              Run All Checkpoints
            </Button>
          </div>

          {checkpoints.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {checkpoints.map((cp) => (
                <div
                  key={cp.id}
                  className={`rounded-xl border p-3.5 space-y-2 text-xs ${
                    cp.status === 'pass'
                      ? 'border-emerald-300 dark:border-emerald-800/60 bg-emerald-50/60 dark:bg-emerald-950/25'
                      : cp.status === 'warn'
                        ? 'border-amber-300 dark:border-amber-800/60 bg-amber-50/60 dark:bg-amber-950/25'
                        : 'border-rose-300 dark:border-rose-800/60 bg-rose-50/60 dark:bg-rose-950/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#222222] dark:text-white">{cp.title}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        cp.status === 'pass'
                          ? 'bg-emerald-600 text-white'
                          : cp.status === 'warn'
                            ? 'bg-amber-600 text-white'
                            : 'bg-rose-600 text-white'
                      }`}
                    >
                      {cp.status}
                    </span>
                  </div>
                  <p className="text-[#5C636A] dark:text-neutral-300">{cp.summary}</p>
                  {cp.details && cp.details.length > 0 && (
                    <ul className="space-y-1 text-[11px] text-neutral-600 dark:text-neutral-400 list-disc pl-4">
                      {cp.details.map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Filter & Search Bar */}
        <div className="bg-white dark:bg-[#1E293B] border border-neutral-200 dark:border-neutral-800 rounded-2xl p-4 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-3.5 md:top-2.5 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search user by name or email..."
              className="w-full min-h-[44px] md:min-h-0 bg-neutral-50 dark:bg-neutral-800/60 text-base md:text-sm text-[#222222] dark:text-[#F8FAFC] pl-9 pr-3 py-2 border border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:border-[#176B58] focus:ring-1 focus:ring-[#176B58]"
            />
          </div>

          <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto scrollbar-none">
            <span className="text-xs text-neutral-500 dark:text-neutral-400 mr-1 hidden sm:inline">
              Filter:
            </span>
            {(
              [
                { id: 'all', label: 'All Users' },
                { id: 'active', label: 'Active' },
                { id: 'blocked', label: 'Blocked' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilterStatus(opt.id)}
                className={`min-h-[44px] md:min-h-0 text-xs px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  filterStatus === opt.id
                    ? 'bg-[#176B58] text-white'
                    : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* User List: Desktop Table & Mobile Cards */}
        <div className="bg-white dark:bg-[#1E293B] border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-xs overflow-hidden">
          {loading ? (
            <div className="p-6 space-y-4">
              <SkeletonBlock lines={4} />
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Users className="w-8 h-8 text-neutral-400 mx-auto" />
              <p className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">
                No users found
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {search ? 'Try adjusting your search criteria.' : 'No registered users in the database yet.'}
              </p>
            </div>
          ) : (
            <>
              {/* Desktop View Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-neutral-50 dark:bg-neutral-800/60 border-b border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 font-medium">
                    <tr>
                      <th className="py-3.5 px-4 font-semibold">User</th>
                      <th className="py-3.5 px-4 font-semibold">Email</th>
                      <th className="py-3.5 px-4 font-semibold">Sign-Up Date</th>
                      <th className="py-3.5 px-4 font-semibold">Status</th>
                      <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
                    {filteredUsers.map((u) => {
                      const isMainAdmin = u.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();
                      const isBusyThis = actionLoadingId === u.uid;

                      return (
                        <tr
                          key={u.uid}
                          className="hover:bg-neutral-50/70 dark:hover:bg-neutral-800/40 transition-colors"
                        >
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3">
                              <div
                                className="w-9 h-9 rounded-full bg-[#176B58] text-white font-semibold text-xs flex items-center justify-center shrink-0"
                                aria-hidden="true"
                              >
                                {(u.displayName || u.email || 'U').slice(0, 2).toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <div className="font-semibold text-neutral-900 dark:text-neutral-100 truncate flex items-center gap-1.5">
                                  <span>{u.displayName || 'Traveler'}</span>
                                  {isMainAdmin && (
                                    <span className="text-[10px] bg-purple-100 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 font-semibold px-2 py-0.5 rounded-full">
                                      Primary Admin
                                    </span>
                                  )}
                                </div>
                                <span className="text-[11px] text-neutral-400 font-mono">
                                  UID: {u.uid.slice(0, 10)}...
                                </span>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-4 text-neutral-600 dark:text-neutral-300">
                            <div className="flex items-center gap-1.5">
                              <Mail className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                              <span className="truncate max-w-[200px]">{u.email || 'N/A'}</span>
                            </div>
                          </td>

                          <td className="py-3.5 px-4 text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                              <span>{formatTimestamp(u.createdAt)}</span>
                            </div>
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {u.isBlocked ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 dark:text-red-400 bg-red-100 dark:bg-red-950/50 px-2.5 py-0.5 rounded-full">
                                <Ban className="w-3 h-3" />
                                Blocked
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-950/50 px-2.5 py-0.5 rounded-full">
                                <CheckCircle className="w-3 h-3" />
                                Active
                              </span>
                            )}
                          </td>

                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-2">
                              {!isMainAdmin && (
                                <>
                                  <Button
                                    variant={u.isBlocked ? 'secondary' : 'secondary'}
                                    size="sm"
                                    loading={isBusyThis}
                                    onClick={() => void handleToggleBlock(u)}
                                    leftIcon={
                                      u.isBlocked ? (
                                        <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                                      ) : (
                                        <Ban className="w-3.5 h-3.5 text-amber-600" />
                                      )
                                    }
                                  >
                                    {u.isBlocked ? 'Unblock' : 'Block'}
                                  </Button>

                                  <Button
                                    variant="danger"
                                    size="sm"
                                    loading={isBusyThis}
                                    onClick={() => setUserToDelete(u)}
                                    leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                                  >
                                    Delete
                                  </Button>
                                </>
                              )}
                              {isMainAdmin && (
                                <span className="text-xs text-neutral-400 italic px-2">
                                  System Admin
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile View Stacked Cards */}
              <div className="md:hidden divide-y divide-neutral-100 dark:divide-neutral-800">
                {filteredUsers.map((u) => {
                  const isMainAdmin = u.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();
                  const isBusyThis = actionLoadingId === u.uid;

                  return (
                    <div key={u.uid} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div
                            className="w-9 h-9 rounded-full bg-[#176B58] text-white font-semibold text-xs flex items-center justify-center shrink-0"
                            aria-hidden="true"
                          >
                            {(u.displayName || u.email || 'U').slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-semibold text-sm text-neutral-900 dark:text-neutral-100">
                              {u.displayName || 'Traveler'}
                            </p>
                            <p className="text-xs text-neutral-500 dark:text-neutral-400">
                              {u.email || 'No email registered'}
                            </p>
                          </div>
                        </div>

                        {u.isBlocked ? (
                          <span className="text-[10px] font-semibold text-red-700 dark:text-red-400 bg-red-100 dark:bg-red-950/50 px-2 py-0.5 rounded-full shrink-0">
                            Blocked
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-950/50 px-2 py-0.5 rounded-full shrink-0">
                            Active
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400 pt-1 border-t border-neutral-100 dark:border-neutral-800">
                        <span>Signed up: {formatTimestamp(u.createdAt)}</span>
                        {isMainAdmin && (
                          <span className="text-[10px] bg-purple-100 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 font-semibold px-2 py-0.5 rounded-full">
                            Primary Admin
                          </span>
                        )}
                      </div>

                      {!isMainAdmin && (
                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <Button
                            variant="secondary"
                            size="sm"
                            fullWidth
                            loading={isBusyThis}
                            onClick={() => void handleToggleBlock(u)}
                            leftIcon={
                              u.isBlocked ? (
                                <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Ban className="w-3.5 h-3.5 text-amber-600" />
                              )
                            }
                          >
                            {u.isBlocked ? 'Unblock' : 'Block User'}
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            fullWidth
                            loading={isBusyThis}
                            onClick={() => setUserToDelete(u)}
                            leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                          >
                            Delete Data
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {userToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#1E293B] border border-neutral-200 dark:border-neutral-800 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3 text-red-600">
              <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-950/50 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                  Delete User Data?
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  This action is permanent and cannot be undone.
                </p>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
              Are you sure you want to delete all data for{' '}
              <strong className="text-neutral-900 dark:text-neutral-100">
                {userToDelete.displayName || userToDelete.email}
              </strong>
              ? This will remove their user profile, saved trips, and chat conversations from MongoDB Atlas.
            </p>

            <div className="pt-2 flex items-center justify-end gap-2 border-t border-neutral-200 dark:border-neutral-800">
              <Button
                variant="secondary"
                size="md"
                onClick={() => setUserToDelete(null)}
                disabled={Boolean(actionLoadingId)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="md"
                loading={Boolean(actionLoadingId)}
                onClick={() => void handleConfirmDelete()}
                leftIcon={<Trash2 className="w-4 h-4" />}
              >
                Permanently Delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
