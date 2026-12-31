import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import express, { Response } from 'express';
import { TOKENS } from '../config/tokens.js';
import {
  ADMIN_EMAIL,
  AuthenticatedRequest,
  clearSessionCookie,
  getAuthenticatedSessionUser,
  requireAdminAuth,
  requireCsrfProtection,
  requireSessionAuth,
  setSessionCookie,
  signSessionToken,
} from './sessionAuth.js';
import { checkDatabaseHealth, connectToDatabase, getCollections } from './mongodb.js';
import {
  checkPineconeHealth,
  getMongoPlacesCount,
  listCatalogPlacesFromMongo,
  listHiddenGemsFromMongo,
  syncAllMongoPlacesToPinecone,
  upsertSinglePlaceToPinecone,
} from './pinecone.js';
import { resolvePlaceImageUrl } from './placeImages.js';
import { fetchWeatherForecastForTrip } from './weather.js';
import { DEFAULT_SEED_PLACES } from '../data/seedPlaces.js';
import type { AdminCheckpointItem } from '../types/index.js';
import {
  ExploreFilterMode,
  extractCityKey,
  matchesExploreFilter,
  normalizeCrowdLevel,
} from '../utils/hiddenGems.js';
import {
  isDisallowedGenericImageUrl,
  resolveDirectPlaceImageUrl,
} from '../utils/placeImages.js';
import {
  clampString,
  isValidResourceId,
  sanitizeForgotPasswordInput,
  sanitizeItinerary,
  sanitizeLoginInput,
  sanitizeMessageRole,
  sanitizeMongoError,
  sanitizeSignupInput,
  sanitizeTripInput,
  sanitizeUserPreferencesInput,
} from './validation.js';

function generateId(prefix: string): string {
  const raw = crypto.randomUUID().replace(/-/g, '');
  return `${prefix}_${raw}`.slice(0, 64);
}

function isDatabaseUnavailableError(safeMessage: string): boolean {
  const lower = safeMessage.toLowerCase();
  return (
    lower.includes('mongodb_uri is missing') ||
    lower.includes('server selection timed out') ||
    lower.includes('mongoserverselectionerror') ||
    lower.includes('mongonetworkerror') ||
    lower.includes('replicasetnoprimary') ||
    lower.includes('enotfound') ||
    lower.includes('econnrefused') ||
    lower.includes('etimedout') ||
    lower.includes('bad auth') ||
    lower.includes('authentication failed') ||
    lower.includes('ssl') ||
    lower.includes('tls')
  );
}

function handleRouteError(res: Response, err: unknown, fallbackMessage: string) {
  const safe = sanitizeMongoError(err);
  console.warn('[TOURISTA AI DB Route]', safe);
  if (isDatabaseUnavailableError(safe)) {
    res.status(503).json({
      error: safe.includes('MONGODB_URI is missing')
        ? safe
        : 'Database is temporarily unavailable. Please check your MongoDB Atlas connection and try again.',
    });
    return;
  }
  res.status(500).json({
    error: fallbackMessage,
  });
}

export function createDbRouter(): express.Router {
  const router = express.Router();

  // Required MongoDB Atlas connection health check route
  router.get('/health/db', async (_req, res) => {
    const health = await checkDatabaseHealth();
    res.status(health.ok ? 200 : 503).json(health);
  });

  // Pinecone vector index connection health check route
  router.get('/health/pinecone', async (_req, res) => {
    const health = await checkPineconeHealth();
    res.status(health.ok ? 200 : 503).json(health);
  });

  // MongoDB-backed user signup with bcrypt password hashing & 30-day httpOnly cookie
  router.post('/auth/signup', async (req, res) => {
    const parsed = sanitizeSignupInput(req.body);
    if (!parsed.valid || !parsed.data) {
      res.status(400).json({ error: parsed.error || 'Please check your signup details.' });
      return;
    }

    const { name, email, password } = parsed.data;

    try {
      const { db } = await connectToDatabase();
      const { users, userPrivateInfo } = getCollections(db);

      const existing = await users.findOne(
        { email },
        { projection: { _id: 0, uid: 1 } },
      );
      if (existing) {
        res.status(409).json({ error: 'Email already registered' });
        return;
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const uid = generateId('usr');
      const isAdmin = email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
      const role: 'admin' | 'user' = isAdmin ? 'admin' : 'user';
      const now = new Date();

      const profileDoc = {
        uid,
        displayName: name,
        email,
        role,
        isBlocked: false,
        preferredCurrency: 'INR',
        travelStyle: 'balanced',
        homeAirport: '',
        createdAt: now,
        updatedAt: now,
      };

      const privateDoc = {
        uid,
        email,
        updatedAt: now,
      };

      await Promise.all([
        users.insertOne({ ...profileDoc, passwordHash }),
        userPrivateInfo.insertOne({ ...privateDoc }),
      ]);

      const token = signSessionToken({ uid, email, name, role });
      setSessionCookie(req, res, token);

      res.status(201).json({
        user: { uid, email, displayName: name, role },
        profile: profileDoc,
        privateInfo: privateDoc,
      });
    } catch (err) {
      handleRouteError(res, err, 'Unable to create your account right now.');
    }
  });

  // MongoDB-backed user login verifying bcrypt password & setting 30-day httpOnly cookie
  router.post('/auth/login', async (req, res) => {
    const parsed = sanitizeLoginInput(req.body);
    if (!parsed.valid || !parsed.data) {
      res.status(400).json({ error: parsed.error || 'Please enter your email and password.' });
      return;
    }

    const { email, password } = parsed.data;

    try {
      const { db } = await connectToDatabase();
      const { users, userPrivateInfo } = getCollections(db);

      const userDoc = (await users.findOne(
        { email },
        { projection: { _id: 0 } },
      )) as Record<string, unknown> | null;

      if (!userDoc) {
        res.status(401).json({ error: 'Account not found' });
        return;
      }

      const storedHash = typeof userDoc.passwordHash === 'string' ? userDoc.passwordHash : '';
      if (!storedHash) {
        res.status(401).json({ error: 'Wrong password' });
        return;
      }

      const passwordValid = await bcrypt.compare(password, storedHash);
      if (!passwordValid) {
        res.status(401).json({ error: 'Wrong password' });
        return;
      }

      if (userDoc.isBlocked === true) {
        res.status(403).json({ error: 'This account has been blocked by an administrator.' });
        return;
      }

      const uid = typeof userDoc.uid === 'string' ? userDoc.uid : '';
      const displayName =
        typeof userDoc.displayName === 'string'
          ? userDoc.displayName
          : email.split('@')[0] || 'Traveler';
      const role: 'admin' | 'user' =
        userDoc.role === 'admin' || email.toLowerCase() === ADMIN_EMAIL.toLowerCase()
          ? 'admin'
          : 'user';

      const { passwordHash: _omitted, ...safeProfile } = userDoc;
      const privateDoc = (await userPrivateInfo.findOne(
        { uid },
        { projection: { _id: 0 } },
      )) as Record<string, unknown> | null;

      const token = signSessionToken({ uid, email, name: displayName, role });
      setSessionCookie(req, res, token);

      res.json({
        user: { uid, email, displayName, role },
        profile: safeProfile,
        privateInfo: privateDoc ?? null,
      });
    } catch (err) {
      handleRouteError(res, err, 'Unable to sign in right now.');
    }
  });

  // Reset password by email in MongoDB users collection and auto-login
  router.post('/auth/forgot-password', async (req, res) => {
    if (!requireCsrfProtection(req, res)) {
      return;
    }

    const parsed = sanitizeForgotPasswordInput(req.body);
    if (!parsed.valid || !parsed.data) {
      res.status(400).json({ error: parsed.error || 'Please enter your email and a new password.' });
      return;
    }

    const { email, newPassword } = parsed.data;

    try {
      const { db } = await connectToDatabase();
      const { users, userPrivateInfo } = getCollections(db);

      const userDoc = (await users.findOne(
        { email },
        { projection: { _id: 0 } },
      )) as Record<string, unknown> | null;

      if (!userDoc) {
        res.status(404).json({ error: 'Account not found, please Create Account' });
        return;
      }

      if (userDoc.isBlocked === true) {
        res.status(403).json({ error: 'This account has been blocked by an administrator.' });
        return;
      }

      const passwordHash = await bcrypt.hash(newPassword, 10);
      const uid = typeof userDoc.uid === 'string' ? userDoc.uid : '';
      const displayName =
        typeof userDoc.displayName === 'string'
          ? userDoc.displayName
          : email.split('@')[0] || 'Traveler';
      const role: 'admin' | 'user' =
        userDoc.role === 'admin' || email.toLowerCase() === ADMIN_EMAIL.toLowerCase()
          ? 'admin'
          : 'user';
      const now = new Date();

      await users.updateOne(
        { uid },
        { $set: { passwordHash, updatedAt: now } },
      );

      const { passwordHash: _omitted, ...safeProfileBase } = userDoc;
      const safeProfile = {
        ...safeProfileBase,
        updatedAt: now,
      };
      const privateDoc = (await userPrivateInfo.findOne(
        { uid },
        { projection: { _id: 0 } },
      )) as Record<string, unknown> | null;

      const token = signSessionToken({ uid, email, name: displayName, role });
      setSessionCookie(req, res, token);

      res.json({
        user: { uid, email, displayName, role },
        profile: safeProfile,
        privateInfo: privateDoc ?? null,
      });
    } catch (err) {
      handleRouteError(res, err, 'Unable to reset your password right now.');
    }
  });

  // Return active Supabase Bearer or cookie session without failing on refresh
  router.get('/auth/me', async (req, res) => {
    try {
      const session = await getAuthenticatedSessionUser(req);
      if (!session) {
        res.json({ authenticated: false, user: null, profile: null, privateInfo: null });
        return;
      }
      if (session.blocked) {
        res.json({
          authenticated: false,
          blocked: true,
          error: 'Your account has been blocked by an administrator.',
          user: null,
          profile: null,
          privateInfo: null,
        });
        return;
      }
      res.json({
        authenticated: true,
        user: {
          uid: session.user.uid,
          email: session.user.email,
          displayName: session.user.name,
          role: session.user.role,
        },
        profile: session.profile,
        privateInfo: session.privateInfo,
      });
    } catch (err) {
      console.warn('[TOURISTA AI] /api/auth/me error:', sanitizeMongoError(err));
      res.json({ authenticated: false, user: null, profile: null, privateInfo: null });
    }
  });

  // Clear session cookie on explicit logout
  router.post('/auth/logout', (req, res) => {
    if (!requireCsrfProtection(req, res)) {
      return;
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  // Update user profile preferences
  router.patch('/users/preferences', requireSessionAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = sanitizeUserPreferencesInput(req.body);
    if (!parsed.valid || !parsed.data) {
      res.status(400).json({ error: parsed.error || 'Invalid preferences.' });
      return;
    }

    try {
      const { db } = await connectToDatabase();
      const { users } = getCollections(db);
      const authUser = req.authUser!;
      const now = new Date();

      await users.updateOne(
        { uid: authUser.uid },
        {
          $set: {
            displayName: parsed.data.displayName,
            preferredCurrency: parsed.data.preferredCurrency,
            travelStyle: parsed.data.travelStyle,
            homeAirport: parsed.data.homeAirport,
            updatedAt: now,
          },
          $setOnInsert: {
            uid: authUser.uid,
            email: authUser.email,
            role: authUser.role,
            isBlocked: false,
            createdAt: now,
          },
        },
        { upsert: true },
      );

      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Unable to save preferences.');
    }
  });

  // List user conversations
  router.get('/conversations', requireSessionAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { db } = await connectToDatabase();
      const { conversations } = getCollections(db);
      const items = await conversations
        .find({ ownerId: req.authUser!.uid }, { projection: { _id: 0 } })
        .sort({ updatedAt: -1 })
        .limit(50)
        .toArray();
      res.json({ items });
    } catch (err) {
      handleRouteError(res, err, 'Unable to load conversations.');
    }
  });

  // Create conversation
  router.post('/conversations', requireSessionAuth, async (req: AuthenticatedRequest, res) => {
    const body =
      req.body && typeof req.body === 'object' && !Array.isArray(req.body)
        ? (req.body as Record<string, unknown>)
        : {};
    const title = clampString(body.title, TOKENS.limits.conversationTitleMax) || 'New Travel Plan';
    const destination = clampString(body.destination, TOKENS.limits.destinationMax);

    const id = generateId('conv');
    const now = new Date();
    const doc = {
      id,
      ownerId: req.authUser!.uid,
      title,
      ...(destination ? { destination } : {}),
      messageCount: 0,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    };

    try {
      const { db } = await connectToDatabase();
      const { conversations } = getCollections(db);
      await conversations.insertOne({ ...doc });
      res.status(201).json({ item: doc });
    } catch (err) {
      handleRouteError(res, err, 'Unable to create conversation.');
    }
  });

  // Rename conversation
  router.patch('/conversations/:id', requireSessionAuth, async (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    if (!isValidResourceId(id)) {
      res.status(400).json({ error: 'Invalid conversation ID.' });
      return;
    }

    const body =
      req.body && typeof req.body === 'object' && !Array.isArray(req.body)
        ? (req.body as Record<string, unknown>)
        : {};
    const title = clampString(body.title, TOKENS.limits.conversationTitleMax);
    if (!title) {
      res.status(400).json({ error: 'Conversation title cannot be empty.' });
      return;
    }

    try {
      const { db } = await connectToDatabase();
      const { conversations } = getCollections(db);
      const result = await conversations.updateOne(
        { id, ownerId: req.authUser!.uid },
        { $set: { title, updatedAt: new Date() } },
      );

      if (result.matchedCount === 0) {
        res.status(404).json({ error: 'Conversation not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Unable to rename conversation.');
    }
  });

  // Delete conversation and its messages
  router.delete('/conversations/:id', requireSessionAuth, async (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    if (!isValidResourceId(id)) {
      res.status(400).json({ error: 'Invalid conversation ID.' });
      return;
    }

    try {
      const { db } = await connectToDatabase();
      const { conversations, messages } = getCollections(db);
      const ownerId = req.authUser!.uid;

      const delConv = await conversations.deleteOne({ id, ownerId });
      if (delConv.deletedCount === 0) {
        res.status(404).json({ error: 'Conversation not found.' });
        return;
      }
      await messages.deleteMany({ conversationId: id, ownerId });
      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Unable to delete conversation.');
    }
  });

  // List messages for a conversation
  router.get('/conversations/:id/messages', requireSessionAuth, async (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    if (!isValidResourceId(id)) {
      res.status(400).json({ error: 'Invalid conversation ID.' });
      return;
    }

    try {
      const { db } = await connectToDatabase();
      const { messages } = getCollections(db);
      const items = await messages
        .find({ conversationId: id, ownerId: req.authUser!.uid }, { projection: { _id: 0 } })
        .sort({ createdAt: 1 })
        .limit(100)
        .toArray();
      res.json({ items });
    } catch (err) {
      handleRouteError(res, err, 'Unable to load conversation messages.');
    }
  });

  // Append a chat turn
  router.post('/conversations/:id/messages', requireSessionAuth, async (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    if (!isValidResourceId(id)) {
      res.status(400).json({ error: 'Invalid conversation ID.' });
      return;
    }

    const body =
      req.body && typeof req.body === 'object' && !Array.isArray(req.body)
        ? (req.body as Record<string, unknown>)
        : {};
    const role = sanitizeMessageRole(body.role);
    const content = clampString(body.content, TOKENS.limits.storedMessageMax);
    const nextMessageCount =
      typeof body.nextMessageCount === 'number' && Number.isFinite(body.nextMessageCount)
        ? Math.max(1, Math.floor(body.nextMessageCount))
        : 1;

    if (!role || !content) {
      res.status(400).json({ error: 'Valid role and message content are required.' });
      return;
    }

    try {
      const { db } = await connectToDatabase();
      const { conversations, messages } = getCollections(db);
      const ownerId = req.authUser!.uid;

      const conv = await conversations.findOne({ id, ownerId }, { projection: { _id: 0, id: 1 } });
      if (!conv) {
        res.status(404).json({ error: 'Conversation not found.' });
        return;
      }

      const now = new Date();
      const messageDoc = {
        id: generateId('msg'),
        conversationId: id,
        ownerId,
        role,
        content,
        createdAt: now,
      };
      const preview = clampString(content.replace(/\s+/g, ' '), TOKENS.limits.previewMax);

      await Promise.all([
        messages.insertOne({ ...messageDoc }),
        conversations.updateOne(
          { id, ownerId },
          {
            $set: {
              lastMessagePreview: preview,
              messageCount: nextMessageCount,
              updatedAt: now,
            },
          },
        ),
      ]);

      res.status(201).json({ item: messageDoc });
    } catch (err) {
      handleRouteError(res, err, 'Unable to save chat message.');
    }
  });

  // List user trips
  router.get('/trips', requireSessionAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { db } = await connectToDatabase();
      const { trips } = getCollections(db);
      const items = await trips
        .find({ ownerId: req.authUser!.uid }, { projection: { _id: 0 } })
        .sort({ updatedAt: -1 })
        .limit(50)
        .toArray();
      res.json({ items });
    } catch (err) {
      handleRouteError(res, err, 'Unable to load saved trips.');
    }
  });

  // Create user trip
  router.post('/trips', requireSessionAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = sanitizeTripInput(req.body);
    if (!parsed.valid || !parsed.data) {
      res.status(400).json({ error: parsed.error || 'Invalid trip data.' });
      return;
    }

    const now = new Date();
    const tripDoc = {
      id: generateId('trip'),
      ownerId: req.authUser!.uid,
      title: parsed.data.title,
      destination: parsed.data.destination,
      ...(parsed.data.startDate ? { startDate: parsed.data.startDate } : {}),
      ...(parsed.data.endDate ? { endDate: parsed.data.endDate } : {}),
      ...(parsed.data.estimatedBudget !== undefined
        ? { estimatedBudget: parsed.data.estimatedBudget }
        : {}),
      currency: parsed.data.currency,
      status: parsed.data.status,
      ...(parsed.data.itinerary ? { itinerary: parsed.data.itinerary } : {}),
      createdAt: now,
      updatedAt: now,
    };

    try {
      const { db } = await connectToDatabase();
      const { trips } = getCollections(db);
      await trips.insertOne({ ...tripDoc });
      res.status(201).json({ item: tripDoc });
    } catch (err) {
      handleRouteError(res, err, 'Unable to create trip.');
    }
  });

  // Update user trip (e.g. accept weather-aware replanned itinerary)
  router.patch('/trips/:id', requireSessionAuth, async (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    if (!isValidResourceId(id)) {
      res.status(400).json({ error: 'Invalid trip ID.' });
      return;
    }

    const body =
      req.body && typeof req.body === 'object' && !Array.isArray(req.body)
        ? (req.body as Record<string, unknown>)
        : {};
    const update: Record<string, unknown> = { updatedAt: new Date() };
    if (body.itinerary !== undefined) {
      const cleanItinerary = sanitizeItinerary(body.itinerary);
      if (!cleanItinerary) {
        res.status(400).json({ error: 'Invalid itinerary format.' });
        return;
      }
      update.itinerary = cleanItinerary;
    }
    if (typeof body.estimatedBudget === 'number' && Number.isFinite(body.estimatedBudget)) {
      update.estimatedBudget = Math.max(0, Math.min(10_000_000, body.estimatedBudget));
    }
    if (body.status === 'planning' || body.status === 'confirmed' || body.status === 'completed') {
      update.status = body.status;
    }

    try {
      const { db } = await connectToDatabase();
      const { trips } = getCollections(db);
      const updated = await trips.findOneAndUpdate(
        { id, ownerId: req.authUser!.uid },
        { $set: update },
        { returnDocument: 'after', projection: { _id: 0 } },
      );
      if (!updated) {
        res.status(404).json({ error: 'Trip not found.' });
        return;
      }
      res.json({ item: updated });
    } catch (err) {
      handleRouteError(res, err, 'Unable to update trip.');
    }
  });

  // Delete user trip
  router.delete('/trips/:id', requireSessionAuth, async (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    if (!isValidResourceId(id)) {
      res.status(400).json({ error: 'Invalid trip ID.' });
      return;
    }

    try {
      const { db } = await connectToDatabase();
      const { trips } = getCollections(db);
      const result = await trips.deleteOne({ id, ownerId: req.authUser!.uid });
      if (result.deletedCount === 0) {
        res.status(404).json({ error: 'Trip not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Unable to delete trip.');
    }
  });

  // Public MongoDB-backed places catalog with verified location-accurate imageUrl & hidden-gem filters
  router.get('/places/catalog', async (req, res) => {
    try {
      const rawFilter = typeof req.query.filter === 'string' ? req.query.filter.trim().toLowerCase() : 'all';
      const filterMode: ExploreFilterMode =
        rawFilter === 'famous' || rawFilter === 'hidden' || rawFilter === 'low-crowd'
          ? rawFilter
          : 'all';
      const cityQuery = typeof req.query.city === 'string' ? req.query.city.trim() : '';
      const rawMaxKm = typeof req.query.maxKm === 'string' ? Number(req.query.maxKm) : NaN;

      let items = await listCatalogPlacesFromMongo();
      if (items.length === 0) {
        items = DEFAULT_SEED_PLACES.map((p) => ({
          mongoId: p.slug,
          name: p.name,
          city: p.city,
          type: p.type,
          description: p.description,
          bestTime: p.bestTime,
          bestTimeToVisit: p.bestTimeToVisit ?? p.bestTime,
          bestSeason: p.bestSeason ?? p.bestTime,
          budget: p.budget,
          country: p.country,
          location: p.location,
          imageUrl: p.imageUrl,
          popularActivities: p.popularActivities,
          isHiddenGem: p.isHiddenGem ?? false,
          crowdLevel: p.crowdLevel ?? (p.isHiddenGem ? 'Low' : 'High'),
          localTip: p.localTip,
          distanceKm: p.distanceKm,
          isIndoor: p.isIndoor,
        }));
      }

      const cityKey = extractCityKey(cityQuery);
      const filtered = items.filter((item) => {
        if (!matchesExploreFilter(item, filterMode)) return false;
        if (cityQuery) {
          const itemKey = extractCityKey(`${item.city} ${item.location || ''}`);
          const hay = `${item.city} ${item.location || ''} ${item.name}`.toLowerCase();
          if (cityKey ? itemKey !== cityKey : !hay.includes(cityQuery.toLowerCase())) {
            return false;
          }
        }
        if (Number.isFinite(rawMaxKm) && typeof item.distanceKm === 'number' && item.distanceKm > rawMaxKm) {
          return false;
        }
        return true;
      });
      res.json({ items: filtered });
    } catch {
      res.json({ items: [] });
    }
  });

  // Public Hidden Gems endpoint (within maxKm, default 10 km)
  router.get('/places/hidden-gems', async (req, res) => {
    try {
      const city = typeof req.query.city === 'string' ? req.query.city.trim() : '';
      const crowd = typeof req.query.crowd === 'string' ? req.query.crowd.trim() : '';
      const parsedKm = typeof req.query.maxKm === 'string' ? Number(req.query.maxKm) : 10;
      const maxDistanceKm = Number.isFinite(parsedKm) ? Math.max(1, Math.min(50, parsedKm)) : 10;
      const items = await listHiddenGemsFromMongo({
        city: city || undefined,
        maxDistanceKm,
        crowdLevel: crowd || undefined,
      });
      res.json({ items });
    } catch {
      res.json({ items: [] });
    }
  });

  // Photo-to-Place history (auth-protected MongoDB persistence)
  router.get('/photo-history', requireSessionAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { db } = await connectToDatabase();
      const { photoHistory } = getCollections(db);
      const items = await photoHistory
        .find({ ownerId: req.authUser!.uid }, { projection: { _id: 0 } })
        .sort({ createdAt: -1 })
        .limit(30)
        .toArray();
      res.json({ items });
    } catch (err) {
      handleRouteError(res, err, 'Unable to load photo identification history.');
    }
  });

  router.post('/photo-history', requireSessionAuth, async (req: AuthenticatedRequest, res) => {
    const body =
      req.body && typeof req.body === 'object' && !Array.isArray(req.body)
        ? (req.body as Record<string, unknown>)
        : {};
    const placeName = clampString(body.placeName, 140);
    if (!placeName) {
      res.status(400).json({ error: 'Place name is required.' });
      return;
    }
    const rawImg = clampString(body.imageUrl, 500);
    const safeImg = rawImg && rawImg.startsWith('https://') && !isDisallowedGenericImageUrl(rawImg)
      ? rawImg
      : undefined;
    const confidence =
      typeof body.confidence === 'number' && Number.isFinite(body.confidence)
        ? Math.max(0, Math.min(100, Math.round(body.confidence)))
        : 0;
    const sourceLabel =
      body.sourceLabel === 'Source: Tourista Database'
        ? 'Source: Tourista Database'
        : 'AI identified';

    const doc = {
      id: generateId('photo'),
      ownerId: req.authUser!.uid,
      placeName,
      city: clampString(body.city, 120),
      state: clampString(body.state, 120),
      confidence,
      category: clampString(body.category, 80) || 'Landmark',
      sourceLabel,
      ...(safeImg ? { imageUrl: safeImg } : {}),
      shortHistory: clampString(body.shortHistory, 600),
      bestTimeToVisit: clampString(body.bestTimeToVisit, 140),
      entryFee: clampString(body.entryFee, 120),
      timings: clampString(body.timings, 120),
      tips: clampString(body.tips, 400),
      createdAt: new Date().toISOString(),
    };

    try {
      const { db } = await connectToDatabase();
      const { photoHistory } = getCollections(db);
      await photoHistory.insertOne({ ...doc });
      res.status(201).json({ item: doc });
    } catch (err) {
      handleRouteError(res, err, 'Unable to save identified place.');
    }
  });

  router.delete('/photo-history/:id', requireSessionAuth, async (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    if (!isValidResourceId(id)) {
      res.status(400).json({ error: 'Invalid photo history ID.' });
      return;
    }
    try {
      const { db } = await connectToDatabase();
      const { photoHistory } = getCollections(db);
      const result = await photoHistory.deleteOne({ id, ownerId: req.authUser!.uid });
      if (result.deletedCount === 0) {
        res.status(404).json({ error: 'History item not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Unable to delete photo history item.');
    }
  });

  // Saved places CRUD routes in MongoDB
  router.get('/saved-places', requireSessionAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { db } = await connectToDatabase();
      const { savedPlaces } = getCollections(db);
      const rawItems = await savedPlaces
        .find({ ownerId: req.authUser!.uid }, { projection: { _id: 0 } })
        .sort({ createdAt: -1 })
        .limit(100)
        .toArray();
      const items = rawItems.map((item) => {
        const name = typeof item.name === 'string' ? item.name : '';
        const city =
          typeof item.city === 'string'
            ? item.city
            : typeof item.location === 'string'
              ? item.location
              : '';
        const rawUrl = typeof item.imageUrl === 'string' ? item.imageUrl : '';
        const safeUrl = resolveDirectPlaceImageUrl(name, rawUrl, city) ?? '';
        return {
          ...item,
          imageUrl: safeUrl,
        };
      });
      res.json({ items });
    } catch (err) {
      handleRouteError(res, err, 'Unable to load saved places.');
    }
  });

  router.post('/saved-places', requireSessionAuth, async (req: AuthenticatedRequest, res) => {
    const body =
      req.body && typeof req.body === 'object' && !Array.isArray(req.body)
        ? (req.body as Record<string, unknown>)
        : {};
    const name = clampString(body.name, 140);
    const location = clampString(body.location, 160);
    const category = clampString(body.category, 60) || 'Destination';
    const notes = clampString(body.notes, 500);
    const city = clampString(body.city, 140) || location || name;
    const type = clampString(body.type, 80) || category;
    const description = clampString(body.description, 800) || notes;
    const bestTime = clampString(body.bestTime, 120);
    const budget = clampString(body.budget, 120);
    const requestedImageUrl = clampString(body.imageUrl, 600);

    if (!name) {
      res.status(400).json({ error: 'Place name is required.' });
      return;
    }

    const resolvedImageUrl = await resolvePlaceImageUrl(
      name,
      city,
      requestedImageUrl || null,
    );

    const crowdLevel = normalizeCrowdLevel(body.crowdLevel);
    const isHiddenGem = body.isHiddenGem === true;
    const bestTimeToVisit = clampString(body.bestTimeToVisit, 140) || bestTime;
    const localTip = clampString(body.localTip, 300);
    const distanceKm =
      typeof body.distanceKm === 'number' && Number.isFinite(body.distanceKm)
        ? Math.max(0, Math.min(500, body.distanceKm))
        : undefined;

    const now = new Date();
    const doc = {
      id: generateId('place'),
      ownerId: req.authUser!.uid,
      name,
      location,
      city,
      category,
      ...(notes ? { notes } : {}),
      ...(resolvedImageUrl ? { imageUrl: resolvedImageUrl } : {}),
      ...(isHiddenGem ? { isHiddenGem: true } : {}),
      ...(crowdLevel ? { crowdLevel } : {}),
      ...(bestTimeToVisit ? { bestTimeToVisit } : {}),
      ...(localTip ? { localTip } : {}),
      ...(distanceKm !== undefined ? { distanceKm } : {}),
      createdAt: now,
    };

    try {
      const { db } = await connectToDatabase();
      const { savedPlaces, places } = getCollections(db);
      await savedPlaces.insertOne({ ...doc });

      const placeDoc = {
        id: doc.id,
        ownerId: doc.ownerId,
        name,
        city,
        type,
        description,
        bestTime,
        budget,
        ...(resolvedImageUrl ? { imageUrl: resolvedImageUrl } : {}),
        ...(location ? { location } : {}),
        createdAt: now,
        updatedAt: now,
      };
      const placeInsert = await places.insertOne({ ...placeDoc });
      const syncOutcome = await upsertSinglePlaceToPinecone({
        _id: placeInsert.insertedId,
        ...placeDoc,
      });

      res.status(201).json({
        item: doc,
        pineconeSynced: syncOutcome.synced,
        ...(syncOutcome.error ? { pineconeSyncError: syncOutcome.error } : {}),
      });
    } catch (err) {
      handleRouteError(res, err, 'Unable to save place.');
    }
  });

  router.delete('/saved-places/:id', requireSessionAuth, async (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    if (!isValidResourceId(id)) {
      res.status(400).json({ error: 'Invalid saved place ID.' });
      return;
    }

    try {
      const { db } = await connectToDatabase();
      const { savedPlaces } = getCollections(db);
      const result = await savedPlaces.deleteOne({ id, ownerId: req.authUser!.uid });
      if (result.deletedCount === 0) {
        res.status(404).json({ error: 'Saved place not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Unable to delete saved place.');
    }
  });

  // Admin: Pinecone connection status + MongoDB places count
  router.get(
    '/admin/pinecone/status',
    requireSessionAuth,
    requireAdminAuth,
    async (_req, res) => {
      const [health, mongoPlacesCount] = await Promise.all([
        checkPineconeHealth(),
        getMongoPlacesCount(),
      ]);
      res.json({
        ...health,
        mongoPlacesCount,
      });
    },
  );

  // Admin: Sync all places from MongoDB to Pinecone integrated embedding index
  router.post(
    '/admin/pinecone/sync',
    requireSessionAuth,
    requireAdminAuth,
    async (_req, res) => {
      try {
        const result = await syncAllMongoPlacesToPinecone();
        const imageSuffix =
          result.updatedImagesCount > 0
            ? ` and updated ${result.updatedImagesCount} place images`
            : '';
        res.json({
          ok: true,
          syncedCount: result.syncedCount,
          updatedImagesCount: result.updatedImagesCount,
          indexName: result.indexName,
          message: `Synced ${result.syncedCount} places${imageSuffix}`,
        });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to sync places to Pinecone.';
        const status = message.includes('is missing') ? 503 : 500;
        res.status(status).json({ error: message });
      }
    },
  );

  // Admin: Feature Checkpoints Verification (Photo-to-Place, Hidden Gems, Weather-Aware Replanning)
  router.get(
    '/admin/checkpoints',
    requireSessionAuth,
    requireAdminAuth,
    async (_req, res) => {
      const checkedAt = new Date().toISOString();
      const geminiReady = Boolean(
        process.env.GEMINI_API_KEY?.trim() &&
          process.env.GEMINI_API_KEY.trim() !== 'MY_GEMINI_API_KEY',
      );

      // 1. Photo-to-Place checkpoint
      const photoCheckpoint: AdminCheckpointItem = {
        id: 'photo-to-place',
        title: 'Photo-to-Place Identification',
        status: geminiReady ? 'pass' : 'warn',
        summary: geminiReady
          ? 'Gemini Vision backend ready with image compression, MIME allowlist, and DB citation lookup.'
          : 'GEMINI_API_KEY missing in Secrets; upload validation and DB lookup work, live Vision requires key.',
        details: [
          `Backend Vision API key: ${geminiReady ? 'Configured (server-side only)' : 'Missing'}`,
          'Allowed formats: image/jpeg, image/png, image/webp (max 2.5 MB decoded)',
          'Low-confidence (<50%) returns top 3 possible matches',
          'Database match citation: "Source: Tourista Database" vs "AI identified"',
        ],
        checkedAt,
      };

      // 2. Hidden Gems & Crowd Level checkpoint
      const citiesToVerify = ['mysore', 'goa', 'bengaluru', 'coorg'] as const;
      const allGems = await listHiddenGemsFromMongo({ maxDistanceKm: 10 });
      const perCityDetails: string[] = [];
      let allCitiesMet = true;
      let badImages = 0;

      for (const c of citiesToVerify) {
        const matches = allGems.filter(
          (g) => extractCityKey(`${g.city} ${g.location || ''}`) === c,
        );
        if (matches.length < 3) allCitiesMet = false;
        perCityDetails.push(`${c[0].toUpperCase()}${c.slice(1)}: ${matches.length} hidden gems (≤10 km)`);
        for (const m of matches) {
          if (!m.imageUrl || isDisallowedGenericImageUrl(m.imageUrl)) {
            badImages += 1;
          }
        }
      }

      const hiddenCheckpoint: AdminCheckpointItem = {
        id: 'hidden-gems',
        title: 'Hidden Gems & Crowd Level',
        status: allCitiesMet && badImages === 0 ? 'pass' : 'warn',
        summary:
          allCitiesMet && badImages === 0
            ? `All 4 core cities have ≥3 hidden gems with verified photos (${allGems.length} total).`
            : `Hidden gems check found ${badImages} invalid image URL(s) or fewer than 3 gems in a city.`,
        details: [
          ...perCityDetails,
          `Placeholder/Unsplash URLs detected: ${badImages}`,
          'Crowd levels: Low (green), Medium (yellow), High (red)',
        ],
        checkedAt,
      };

      // 3. Weather-Aware Replanning checkpoint
      let weatherStatus: AdminCheckpointItem['status'] = 'pass';
      let weatherSummary = '';
      const weatherDetails: string[] = [];
      try {
        const forecast = await fetchWeatherForecastForTrip({ destination: 'Mysore', days: 3 });
        weatherStatus = forecast.days.length >= 3 ? 'pass' : 'warn';
        weatherSummary =
          forecast.source === 'open-meteo'
            ? `Live Open-Meteo forecast returned ${forecast.days.length} day(s) for Mysore.`
            : `Seasonal estimate fallback active (${forecast.days.length} day(s) for Mysore).`;
        weatherDetails.push(`Data source: ${forecast.sourceLabel}`);
        weatherDetails.push('Rain alert threshold: >60% precipitation chance');
        weatherDetails.push('Extreme heat threshold: ≥36°C');
        weatherDetails.push(`Gemini indoor replanning: ${geminiReady ? 'Live AI + DB' : 'MongoDB indoor swap fallback'}`);
      } catch (err) {
        weatherStatus = 'fail';
        weatherSummary = err instanceof Error ? err.message : 'Weather checkpoint failed.';
      }

      const weatherCheckpoint: AdminCheckpointItem = {
        id: 'weather-replanning',
        title: 'Weather-Aware Replanning',
        status: weatherStatus,
        summary: weatherSummary,
        details: weatherDetails,
        checkedAt,
      };

      res.json({
        ok: true,
        checkpoints: [photoCheckpoint, hiddenCheckpoint, weatherCheckpoint],
      });
    },
  );

  // Admin: list all registered users
  router.get(
    '/admin/users',
    requireSessionAuth,
    requireAdminAuth,
    async (_req, res) => {
      try {
        const { db } = await connectToDatabase();
        const { users } = getCollections(db);
        const items = await users
          .find({}, { projection: { _id: 0, passwordHash: 0 } })
          .sort({ createdAt: -1 })
          .toArray();
        res.json({ items });
      } catch (err) {
        handleRouteError(res, err, 'Unable to load user accounts.');
      }
    },
  );

  // Admin: block / unblock a user
  router.patch(
    '/admin/users/:userId/block',
    requireSessionAuth,
    requireAdminAuth,
    async (req, res) => {
      const { userId } = req.params;
      if (!isValidResourceId(userId)) {
        res.status(400).json({ error: 'Invalid user ID.' });
        return;
      }

      const body =
        req.body && typeof req.body === 'object' && !Array.isArray(req.body)
          ? (req.body as Record<string, unknown>)
          : {};
      if (typeof body.isBlocked !== 'boolean') {
        res.status(400).json({ error: 'isBlocked boolean is required.' });
        return;
      }

      try {
        const { db } = await connectToDatabase();
        const { users } = getCollections(db);
        const target = await users.findOne({ uid: userId }, { projection: { _id: 0, email: 1 } });
        if (!target) {
          res.status(404).json({ error: 'User not found.' });
          return;
        }
        if (
          typeof target.email === 'string' &&
          target.email.toLowerCase() === ADMIN_EMAIL.toLowerCase()
        ) {
          res.status(400).json({ error: 'The primary administrator cannot be blocked.' });
          return;
        }

        await users.updateOne(
          { uid: userId },
          { $set: { isBlocked: body.isBlocked, updatedAt: new Date() } },
        );
        res.json({ ok: true });
      } catch (err) {
        handleRouteError(res, err, 'Unable to update user block status.');
      }
    },
  );

  // Admin: delete all user data
  router.delete(
    '/admin/users/:userId',
    requireSessionAuth,
    requireAdminAuth,
    async (req, res) => {
      const { userId } = req.params;
      if (!isValidResourceId(userId)) {
        res.status(400).json({ error: 'Invalid user ID.' });
        return;
      }

      try {
        const { db } = await connectToDatabase();
        const { users, userPrivateInfo, conversations, messages, trips, savedPlaces } =
          getCollections(db);

        const target = await users.findOne({ uid: userId }, { projection: { _id: 0, email: 1 } });
        if (
          target &&
          typeof target.email === 'string' &&
          target.email.toLowerCase() === ADMIN_EMAIL.toLowerCase()
        ) {
          res.status(400).json({ error: 'The primary administrator account cannot be deleted.' });
          return;
        }

        await Promise.all([
          trips.deleteMany({ ownerId: userId }),
          messages.deleteMany({ ownerId: userId }),
          conversations.deleteMany({ ownerId: userId }),
          savedPlaces.deleteMany({ ownerId: userId }),
          userPrivateInfo.deleteOne({ uid: userId }),
          users.deleteOne({ uid: userId }),
        ]);

        res.json({ ok: true });
      } catch (err) {
        handleRouteError(res, err, 'Unable to delete user data.');
      }
    },
  );

  // --- Ratings & Reviews (Feedback) ---
  router.get('/feedback', async (_req, res) => {
    try {
      const { db } = await connectToDatabase();
      const feedbackColl = db.collection('feedback');
      const items = await feedbackColl
        .find({}, { projection: { _id: 0 } })
        .sort({ createdAt: -1 })
        .limit(100)
        .toArray();
      res.json({ ok: true, items });
    } catch (err) {
      handleRouteError(res, err, 'Unable to load reviews.');
    }
  });

  router.post('/feedback', async (req, res) => {
    try {
      const body = req.body || {};
      const rating = typeof body.rating === 'number' && Number.isFinite(body.rating) ? Math.max(1, Math.min(5, Math.round(body.rating))) : 0;
      const category = clampString(body.category, 40) || 'Overall';
      const message = clampString(body.message, 1000);
      const userName = clampString(body.userName, 64) || 'Traveler';
      const userId = isValidResourceId(body.userId) ? body.userId : undefined;

      if (!rating || !message) {
        res.status(400).json({ error: 'Please provide a 1-5 star rating and review message.' });
        return;
      }

      const { db } = await connectToDatabase();
      const feedbackColl = db.collection('feedback');
      const item = {
        id: generateId('fb'),
        userId,
        userName,
        rating,
        category,
        message,
        createdAt: new Date().toISOString(),
      };
      await feedbackColl.insertOne(item);
      res.status(201).json({ ok: true, item });
    } catch (err) {
      handleRouteError(res, err, 'Unable to submit review.');
    }
  });

  // --- Support & Help (Support Tickets) ---
  router.get('/support/tickets', requireAdminAuth, async (_req, res) => {
    try {
      const { db } = await connectToDatabase();
      const ticketsColl = db.collection('supportTickets');
      const items = await ticketsColl
        .find({}, { projection: { _id: 0 } })
        .sort({ createdAt: -1 })
        .limit(100)
        .toArray();
      res.json({ ok: true, items });
    } catch (err) {
      handleRouteError(res, err, 'Unable to load support tickets.');
    }
  });

  router.post('/support/tickets', async (req, res) => {
    try {
      const body = req.body || {};
      const subject = clampString(body.subject, 80) || 'Bug/Problem';
      const message = clampString(body.message, 2000);
      const userName = clampString(body.userName, 64) || 'Traveler';
      const email = clampString(body.email, 254) || 'traveler@tourista.ai';
      const userId = isValidResourceId(body.userId) ? body.userId : undefined;
      const screenshotUrl = clampString(body.screenshotUrl, 1000) || undefined;

      if (!message) {
        res.status(400).json({ error: 'Please enter a message describing your problem or request.' });
        return;
      }

      const { db } = await connectToDatabase();
      const ticketsColl = db.collection('supportTickets');
      const randomRef = Math.floor(1000 + Math.random() * 9000);
      const ticketId = `T${randomRef}`;

      const item = {
        id: ticketId,
        userId,
        userName,
        email,
        subject,
        message,
        ...(screenshotUrl ? { screenshotUrl } : {}),
        status: 'Open' as const,
        createdAt: new Date().toISOString(),
      };
      await ticketsColl.insertOne(item);
      res.status(201).json({ ok: true, item, reference: `Ticket #${ticketId} submitted, we will get back to you.` });
    } catch (err) {
      handleRouteError(res, err, 'Unable to submit support ticket.');
    }
  });

  router.patch('/support/tickets/:id/resolve', requireAdminAuth, async (req, res) => {
    try {
      const ticketId = req.params.id;
      if (!ticketId) {
        res.status(400).json({ error: 'Invalid ticket ID.' });
        return;
      }
      const { db } = await connectToDatabase();
      const ticketsColl = db.collection('supportTickets');
      const result = await ticketsColl.updateOne(
        { id: ticketId },
        { $set: { status: 'Resolved' } },
      );
      if (result.matchedCount === 0) {
        res.status(404).json({ error: 'Support ticket not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Unable to resolve support ticket.');
    }
  });

  return router;
}
