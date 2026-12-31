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
  syncAllMongoPlacesToPinecone,
  upsertSinglePlaceToPinecone,
} from './pinecone.js';
import {
  clampString,
  isValidResourceId,
  sanitizeForgotPasswordInput,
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

  // Saved places CRUD routes in MongoDB
  router.get('/saved-places', requireSessionAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { db } = await connectToDatabase();
      const { savedPlaces } = getCollections(db);
      const items = await savedPlaces
        .find({ ownerId: req.authUser!.uid }, { projection: { _id: 0 } })
        .sort({ createdAt: -1 })
        .limit(100)
        .toArray();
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

    if (!name) {
      res.status(400).json({ error: 'Place name is required.' });
      return;
    }

    const now = new Date();
    const doc = {
      id: generateId('place'),
      ownerId: req.authUser!.uid,
      name,
      location,
      category,
      ...(notes ? { notes } : {}),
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
        res.json({
          ok: true,
          syncedCount: result.syncedCount,
          indexName: result.indexName,
          message: `Synced ${result.syncedCount} places`,
        });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to sync places to Pinecone.';
        const status = message.includes('is missing') ? 503 : 500;
        res.status(status).json({ error: message });
      }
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

  return router;
}
