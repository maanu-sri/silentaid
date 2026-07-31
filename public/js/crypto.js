/* ============================================================
   crypto.js — SilentAid data encryption engine
   ------------------------------------------------------------
   Data is still encrypted at rest with AES-256-GCM, with the
   key derived from the user's passkey via PBKDF2 (150,000
   rounds) — same as before.

   CHANGE: the app no longer asks for the passkey on every open.
   After the passkey unlocks the profile once, the derived key is
   cached in localStorage so the app can decrypt automatically on
   future visits. The passkey is only asked for again when the
   user wants to UPDATE the medical profile / contacts, as an
   extra confirmation step before saving changes.

   Trade-off, stated plainly: caching the key means anyone with
   access to this browser/device can open the app without the
   passkey. This matches what was asked for (open the app freely,
   gate only the edit action) — it is a usability choice, not a
   claim that the data is protected from someone holding the
   unlocked device itself.
   ============================================================ */

const SA_STORAGE_KEY = 'sa_secure_profile_v2';
const SA_CACHED_KEY = 'sa_cached_session_key';
const PBKDF2_ITERATIONS = 150000;

let _sessionKey = null; // in-memory AES-GCM CryptoKey for the current page load

function _b64FromBytes(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}
function _bytesFromB64(b64) {
  return new Uint8Array(atob(b64).split('').map(c => c.charCodeAt(0)));
}

function generateSaltB64() {
  return _b64FromBytes(crypto.getRandomValues(new Uint8Array(16)));
}

/** Derives an AES-GCM key from passkey + salt. extractable=true lets us cache it. */
async function _deriveKey(passkey, saltB64, extractable) {
  const salt = _bytesFromB64(saltB64);
  const passBytes = new TextEncoder().encode(passkey);
  const baseKey = await crypto.subtle.importKey('raw', passBytes, 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    extractable,
    ['encrypt', 'decrypt']
  );
}

async function _cacheKey(key) {
  const raw = await crypto.subtle.exportKey('raw', key);
  localStorage.setItem(SA_CACHED_KEY, _b64FromBytes(raw));
}

async function _importCachedKey() {
  const b64 = localStorage.getItem(SA_CACHED_KEY);
  if (!b64) return null;
  try {
    return await crypto.subtle.importKey('raw', _bytesFromB64(b64), { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
  } catch (e) {
    return null;
  }
}

function clearSessionKey() {
  _sessionKey = null;
}

async function encryptData(text) {
  if (!_sessionKey) throw new Error('No session key — profile is locked.');
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(text);
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, _sessionKey, encoded);
  return { ciphertext: _b64FromBytes(encrypted), iv: _b64FromBytes(iv) };
}

async function decryptData(obj, keyOverride) {
  const key = keyOverride || _sessionKey;
  if (!key) throw new Error('No session key — profile is locked.');
  const iv = _bytesFromB64(obj.iv);
  const ciphertext = _bytesFromB64(obj.ciphertext);
  const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
  return new TextDecoder().decode(decrypted);
}

function hasStoredAccount() {
  return !!localStorage.getItem(SA_STORAGE_KEY);
}

/**
 * First-time signup: derives + caches the key so the app opens
 * without a passkey from now on.
 */
async function createAccount(passkey, profile) {
  const salt = generateSaltB64();
  const key = await _deriveKey(passkey, salt, true);
  _sessionKey = key;
  const payload = await encryptData(JSON.stringify(profile));
  localStorage.setItem(SA_STORAGE_KEY, JSON.stringify({ salt, payload }));
  await _cacheKey(key);
  return profile;
}

/**
 * Tries to open the stored profile using the CACHED key, with no
 * passkey prompt. Used on every normal app open. Returns the
 * profile object on success, or null if there is no valid cache
 * (e.g. the user explicitly logged out, or cache was cleared).
 */
async function tryAutoUnlock() {
  const raw = localStorage.getItem(SA_STORAGE_KEY);
  if (!raw) return null;
  const cachedKey = await _importCachedKey();
  if (!cachedKey) return null;
  try {
    const stored = JSON.parse(raw);
    const decrypted = await decryptData(stored.payload, cachedKey);
    const profile = JSON.parse(decrypted);
    _sessionKey = cachedKey;
    return profile;
  } catch (e) {
    return null;
  }
}

/**
 * Explicit passkey unlock — reached after the user chooses to log
 * out, or in the rare case the browser has lost the cached key on
 * its own. There is no automatic "lock"; this only ever runs when
 * the cache is intentionally or accidentally missing.
 */
async function unlockAccount(passkey) {
  const raw = localStorage.getItem(SA_STORAGE_KEY);
  if (!raw) return null;
  const stored = JSON.parse(raw);
  const key = await _deriveKey(passkey, stored.salt, true);
  try {
    const decrypted = await decryptData(stored.payload, key);
    const profile = JSON.parse(decrypted);
    _sessionKey = key;
    await _cacheKey(key); // restore auto-login for future opens
    return profile;
  } catch (e) {
    return null;
  }
}

/**
 * Re-verifies the passkey before allowing a profile update.
 * This is the ONLY place the passkey is asked for once the app
 * has been opened. On success it also refreshes the session key
 * (harmless — it will be the same key) and returns true.
 */
async function verifyPasskeyForEdit(passkey) {
  const raw = localStorage.getItem(SA_STORAGE_KEY);
  if (!raw) return false;
  const stored = JSON.parse(raw);
  try {
    const key = await _deriveKey(passkey, stored.salt, true);
    await decryptData(stored.payload, key); // throws if wrong passkey
    _sessionKey = key;
    await _cacheKey(key);
    return true;
  } catch (e) {
    return false;
  }
}

/** Re-encrypts and saves an updated profile using the current session key. */
async function saveAccount(profile) {
  const raw = localStorage.getItem(SA_STORAGE_KEY);
  const stored = raw ? JSON.parse(raw) : { salt: generateSaltB64() };
  const payload = await encryptData(JSON.stringify(profile));
  localStorage.setItem(SA_STORAGE_KEY, JSON.stringify({ salt: stored.salt, payload }));
  return profile;
}

/**
 * Logout — an explicit, user-initiated action (not an automatic lock).
 * Clears only the cached key, so the passkey is required the next
 * time the app is opened. The encrypted profile itself is untouched.
 */
function logOutDevice() {
  localStorage.removeItem(SA_CACHED_KEY);
  clearSessionKey();
}

/** Full reset — used by "Forgot passkey / Reset device data". */
function wipeAccount() {
  localStorage.removeItem(SA_STORAGE_KEY);
  localStorage.removeItem(SA_CACHED_KEY);
  clearSessionKey();
}