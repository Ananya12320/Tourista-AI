import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractDatabaseName,
  isValidResourceId,
  normalizeMongoUri,
  parseBearerToken,
  parseCookieHeader,
  sanitizeForgotPasswordInput,
  sanitizeLoginInput,
  sanitizeMongoError,
  sanitizeSignupInput,
  sanitizeTripInput,
  sanitizeUserPreferencesInput,
} from './validation';

test('normalizeMongoUri strips quotes, encodes unencoded password chars, and flags placeholders', () => {
  const quoted = normalizeMongoUri('"mongodb+srv://alice:p@ss#1@cluster.mongodb.net/tourista_ai"');
  assert.equal(quoted.hasPlaceholder, false);
  assert.equal(
    quoted.uri,
    'mongodb+srv://alice:p%40ss%231@cluster.mongodb.net/tourista_ai',
  );

  const placeholder = normalizeMongoUri('mongodb+srv://alice:<db_password>@cluster.mongodb.net/');
  assert.equal(placeholder.hasPlaceholder, true);
});

test('extractDatabaseName parses explicit database or uses default', () => {
  assert.equal(
    extractDatabaseName('mongodb+srv://user:pass@cluster.mongodb.net/my_travel_db?retryWrites=true'),
    'my_travel_db',
  );
  assert.equal(
    extractDatabaseName('mongodb+srv://user:pass@cluster.mongodb.net/?retryWrites=true'),
    'tourista_ai',
  );
  assert.equal(
    extractDatabaseName('mongodb://localhost:27017'),
    'tourista_ai',
  );
});

test('sanitizeMongoError redacts credentials from URI', () => {
  const err = new Error('Connection failed for mongodb+srv://admin:secret123@cluster0.mongodb.net/db');
  const safe = sanitizeMongoError(err);
  assert.equal(safe.includes('secret123'), false);
  assert.equal(safe.includes('mongodb://[redacted]'), true);
});

test('isValidResourceId rejects NoSQL operator objects and bad strings', () => {
  assert.equal(isValidResourceId('conv_abc123_XYZ'), true);
  assert.equal(isValidResourceId({ $ne: '' }), false);
  assert.equal(isValidResourceId('../etc/passwd'), false);
  assert.equal(isValidResourceId(''), false);
});

test('parseBearerToken extracts JWT only for valid Bearer format', () => {
  assert.equal(parseBearerToken('Bearer aaa.bbb.ccc'), 'aaa.bbb.ccc');
  assert.equal(parseBearerToken('bearer aaa.bbb.ccc'), 'aaa.bbb.ccc');
  assert.equal(parseBearerToken('Bearer invalid'), null);
  assert.equal(parseBearerToken(undefined), null);
});

test('sanitizeUserPreferencesInput enforces displayName and defaults currency to INR', () => {
  const bad = sanitizeUserPreferencesInput({ displayName: '   ' });
  assert.equal(bad.valid, false);

  const ok = sanitizeUserPreferencesInput({
    displayName: '  Ananya ',
    preferredCurrency: 'INVALID',
    travelStyle: 'luxury',
    homeAirport: 'BLR',
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.data?.displayName, 'Ananya');
  assert.equal(ok.data?.preferredCurrency, 'INR');
  assert.equal(ok.data?.travelStyle, 'luxury');
  assert.equal(ok.data?.homeAirport, 'BLR');
});

test('sanitizeTripInput clamps budget and validates destination', () => {
  assert.equal(sanitizeTripInput({ title: 'Test' }).valid, false);

  const res = sanitizeTripInput({
    title: 'Kyoto Escape',
    destination: 'Kyoto, Japan',
    estimatedBudget: -50,
    currency: 'INR',
    status: 'planning',
  });
  assert.equal(res.valid, true);
  assert.equal(res.data?.estimatedBudget, 0);
  assert.equal(res.data?.currency, 'INR');
});

test('parseCookieHeader extracts cookie value cleanly', () => {
  assert.equal(parseCookieHeader('foo=1; tourista_session=abc.def; bar=2', 'tourista_session'), 'abc.def');
  assert.equal(parseCookieHeader('foo=1; bar=2', 'tourista_session'), null);
  assert.equal(parseCookieHeader(undefined, 'tourista_session'), null);
});

test('sanitizeSignupInput validates name, normalized email, and password length', () => {
  assert.equal(sanitizeSignupInput({ name: '', email: 'a@b.com', password: 'secret' }).valid, false);
  assert.equal(sanitizeSignupInput({ name: 'Ada', email: 'not-email', password: 'secret' }).valid, false);
  assert.equal(sanitizeSignupInput({ name: 'Ada', email: 'a@b.com', password: '123' }).valid, false);

  const ok = sanitizeSignupInput({ name: '  Ada Lovelace ', email: 'ADA@Example.COM ', password: 'password123' });
  assert.equal(ok.valid, true);
  assert.equal(ok.data?.name, 'Ada Lovelace');
  assert.equal(ok.data?.email, 'ada@example.com');
  assert.equal(ok.data?.password, 'password123');
});

test('sanitizeLoginInput rejects non-string emails/passwords and normalizes email', () => {
  assert.equal(sanitizeLoginInput({ email: { $ne: '' }, password: 'secret' }).valid, false);
  assert.equal(sanitizeLoginInput({ email: 'user@test.com', password: '' }).valid, false);

  const ok = sanitizeLoginInput({ email: ' User@Test.COM ', password: 'mypassword' });
  assert.equal(ok.valid, true);
  assert.equal(ok.data?.email, 'user@test.com');
});

test('sanitizeForgotPasswordInput normalizes email and enforces newPassword rules', () => {
  assert.equal(
    sanitizeForgotPasswordInput({ email: { $ne: '' }, newPassword: 'newpass123' }).valid,
    false,
  );
  assert.equal(
    sanitizeForgotPasswordInput({ email: 'user@example.com', newPassword: '123' }).valid,
    false,
  );

  const ok = sanitizeForgotPasswordInput({
    email: '  USER@Example.COM ',
    newPassword: 'newpassword123',
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.data?.email, 'user@example.com');
  assert.equal(ok.data?.newPassword, 'newpassword123');
});


