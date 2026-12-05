/**
 * EasyTeam Chat Service
 *
 * Manages ephemeral chat room lifecycle, key generation, encryption,
 * and Firebase Realtime Database operations for the EasyTeam feature.
 */

import CryptoJS from 'crypto-js';
import { ref, get, update, set, push, remove, serverTimestamp, onDisconnect, onChildAdded, onValue, query, orderByChild, runTransaction } from 'firebase/database';
import { database, ensureFirebaseUser } from './firebase';
import type { ChatRoom, DecryptedMessage, ParticipantRole, RoomStatus } from './chatService.types';

// ─── Internal Session State ─────────────────────────────────────────────────

let currentRoomId: string | null = null;
let currentChatKey: string | null = null;
let currentRole: ParticipantRole | null = null;

/** Active listener unsubscribe functions, cleared on disconnect */
const unsubscribeListeners: Array<() => void> = [];

// ─── Key Generation & Room ID Derivation ────────────────────────────────────

export class EasyTeamSecureContextError extends Error {
  constructor() {
    super('EasyTeam requires HTTPS or localhost for secure encryption');
    this.name = 'EasyTeamSecureContextError';
  }
}

export function isEasyTeamEncryptionAvailable(): boolean {
  return !!globalThis.crypto?.subtle && typeof globalThis.crypto.getRandomValues === 'function';
}

function requireSecureEncryption(): void {
  if (!isEasyTeamEncryptionAvailable()) throw new EasyTeamSecureContextError();
}

export function generateChatKey(): string {
  requireSecureEncryption();
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return uint8ArrayToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function isValidChatKey(chatKey: string): boolean {
  return /^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(chatKey);
}

/**
 * Derives a deterministic room ID from a chat key using SHA-256.
 * The random key itself is never exposed in database paths.
 */
export function chatKeyToRoomId(chatKey: string): string {
  return CryptoJS.SHA256(chatKey).toString();
}

// ─── Message Encryption & Decryption ────────────────────────────────────────

/**
 * Encrypts a message text using the chat key and returns a base64-encoded string
 * suitable for Firebase storage.
 *
 * Uses AES-GCM with a fresh 96-bit nonce for each message.
 */
export async function encryptMessage(text: string, chatKey: string): Promise<string> {
  const key = await importChatKey(chatKey);
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, new TextEncoder().encode(text));
  const payload = new Uint8Array(nonce.length + encrypted.byteLength);
  payload.set(nonce);
  payload.set(new Uint8Array(encrypted), nonce.length);
  return uint8ArrayToBase64(payload);
}

/**
 * Decrypts a base64-encoded encrypted message using the chat key.
 *
 * Rejects ciphertext that has been modified or encrypted with another key.
 */
export async function decryptMessage(base64Data: string, chatKey: string): Promise<string> {
  const payload = base64ToUint8Array(base64Data);
  if (payload.length < 28) throw new Error('Invalid encrypted message');
  const key = await importChatKey(chatKey);
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: payload.slice(0, 12) }, key, payload.slice(12)
  );
  return new TextDecoder().decode(decrypted);
}

async function importChatKey(chatKey: string): Promise<CryptoKey> {
  if (!isValidChatKey(chatKey)) throw new Error('Invalid chat key');
  requireSecureEncryption();
  const bytes = base64ToUint8Array(chatKey.replace(/-/g, '+').replace(/_/g, '/') + '=');
  return crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

// ─── Base64 Helpers ─────────────────────────────────────────────────────────

/**
 * Converts a Uint8Array to a base64-encoded string.
 * Uses btoa with proper binary-to-string conversion for arbitrary byte data.
 */
function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Converts a base64-encoded string back to a Uint8Array.
 * Uses atob with proper string-to-binary conversion for arbitrary byte data.
 */
function base64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}


// ─── Session State Accessors ────────────────────────────────────────────────

/** Returns the current room ID, or null if not connected */
export function getCurrentRoomId(): string | null {
  return currentRoomId;
}

/** Returns the current chat key, or null if not connected */
export function getCurrentChatKey(): string | null {
  return currentChatKey;
}

/** Returns the current participant role, or null if not connected */
export function getCurrentRole(): ParticipantRole | null {
  return currentRole;
}

// ─── Firebase RTDB Room Lifecycle ───────────────────────────────────────────

/**
 * Creates a new ephemeral chat room.
 *
 * Generates a unique chat key, derives the room ID, writes the initial
 * metadata to Firebase RTDB (status: "waiting", createdAt, participantCount: 1),
 * sets up presence tracking for the creator, and configures an onDisconnect
 * handler to clean up presence if the connection drops unexpectedly.
 *
 * @returns Object containing the roomId and chatKey for sharing
 * @throws Error with a user-friendly message if room creation fails
 */
export async function createRoom(): Promise<{ roomId: string; chatKey: string }> {
  requireSecureEncryption();
  let createdRoomId: string | null = null;
  try {
    const uid = await ensureFirebaseUser();
    const chatKey = generateChatKey();
    const roomId = chatKeyToRoomId(chatKey);

    const roomRef = ref(database, `/easyteam/rooms/${roomId}`);
    await set(roomRef, {
      creatorUid: uid,
      meta: { status: 'waiting', createdAt: serverTimestamp(), lastActivity: serverTimestamp(), participantCount: 1 },
    });
    createdRoomId = roomId;

    const presenceRef = ref(database, `/easyteam/rooms/${roomId}/presence/creator`);
    await onDisconnect(presenceRef).remove();
    await set(presenceRef, true);

    // Store session state internally
    currentRoomId = roomId;
    currentChatKey = chatKey;
    currentRole = 'creator';

    return { roomId, chatKey };
  } catch (error) {
    if (createdRoomId) {
      try {
        await remove(ref(database, `/easyteam/rooms/${createdRoomId}`));
      } catch (cleanupError) {
        console.error('[EasyTeam] Failed to remove incomplete room:', cleanupError);
      }
    }
    // Reset state on failure
    currentRoomId = null;
    currentChatKey = null;
    currentRole = null;

    if (error instanceof Error) {
      throw new Error(`Failed to create room: ${error.message}`);
    }
    throw new Error('Failed to create room: An unexpected error occurred');
  }
}

/**
 * Joins an existing chat room using the provided chat key.
 *
 * Validates the room exists and is not full (max 2 participants),
 * updates the room status to "active", sets up presence tracking
 * with onDisconnect handler, and stores the session state internally.
 *
 * @param chatKey - The key shared by the room creator
 * @returns The ChatRoom metadata after successfully joining
 * @throws Error with descriptive message for invalid rooms or full rooms
 */
export async function joinRoom(chatKey: string): Promise<ChatRoom> {
  requireSecureEncryption();
  let claimedUid: string | null = null;
  let claimPath: string | null = null;
  try {
    if (!isValidChatKey(chatKey)) throw new Error('Invalid chat key');
    const uid = await ensureFirebaseUser();
    const roomId = chatKeyToRoomId(chatKey);
    claimPath = `/easyteam/rooms/${roomId}/joinerUid`;
    const claim = await runTransaction(ref(database, claimPath), existing => existing === null ? uid : undefined);
    if (!claim.committed) throw new Error('Room full');
    claimedUid = uid;
    const metaRef = ref(database, `/easyteam/rooms/${roomId}/meta`);

    // Read room metadata to check existence and availability
    const snapshot = await get(metaRef);

    if (!snapshot.exists()) {
      throw new Error('Room not found');
    }

    const meta = snapshot.val() as {
      status: string;
      createdAt: number;
      participantCount: number;
    };

    if (meta.participantCount >= 2) {
      throw new Error('Room full');
    }

    const presenceRef = ref(database, `/easyteam/rooms/${roomId}/presence/joiner`);
    await onDisconnect(presenceRef).remove();
    await set(presenceRef, true);

    await update(metaRef, {
      status: 'active',
      participantCount: 2,
      lastActivity: serverTimestamp(),
    });
    claimedUid = null;

    // Store session state internally
    currentRoomId = roomId;
    currentChatKey = chatKey;
    currentRole = 'joiner';

    // Return ChatRoom metadata
    return {
      roomId,
      status: 'active',
      createdAt: meta.createdAt,
      participantCount: 2,
    };
  } catch (error) {
    if (claimedUid && claimPath) {
      try {
        const presencePath = claimPath.replace(/joinerUid$/, 'presence/joiner');
        await remove(ref(database, presencePath));
        await runTransaction(ref(database, claimPath), existing => existing === claimedUid ? null : undefined);
      } catch (cleanupError) {
        console.error('[EasyTeam] Failed to release room reservation:', cleanupError);
      }
    }
    // Re-throw descriptive errors, wrap unknown Firebase errors
    if (error instanceof Error) {
      if (error.message === 'Room not found' || error.message === 'Room full') {
        throw error;
      }
      throw new Error(`Failed to join room: ${error.message}`);
    }
    throw new Error('Failed to join room: An unexpected error occurred');
  }
}

// ─── Send Message ───────────────────────────────────────────────────────────

/**
 * Sends an encrypted message to the current chat room.
 *
 * Encrypts the text using the chat key, then pushes a new message entry
 * to the messages node in Firebase RTDB with sender role and server timestamp.
 *
 * @param text - The plaintext message to send
 */
export async function sendMessage(text: string): Promise<void> {
  if (!currentRoomId || !currentChatKey || !currentRole) {
    throw new Error('Not connected to an EasyTeam room');
  }
  const roomId = currentRoomId;
  const role = currentRole;
  const encryptedData = await encryptMessage(text, currentChatKey);
  if (currentRoomId !== roomId || currentRole !== role) {
    throw new Error('The EasyTeam session changed before the message was sent');
  }
  const roomRef = ref(database, `/easyteam/rooms/${roomId}`);
  const messageId = push(ref(database, `/easyteam/rooms/${roomId}/messages`)).key;
  if (!messageId) throw new Error('Failed to allocate a message ID');
  await update(roomRef, {
    [`messages/${messageId}`]: { data: encryptedData, sender: role, ts: serverTimestamp() },
    'meta/lastActivity': serverTimestamp(),
  });
}

/**
 * Registers an unsubscribe function to be called on disconnect.
 * Used by listener setup functions (onMessage, onPresenceChange, onRoomStatusChange)
 * to ensure all active listeners are cleaned up when the session ends.
 */
export function registerListener(unsubscribe: () => void): void {
  unsubscribeListeners.push(unsubscribe);
}

// ─── Disconnect & Cleanup ───────────────────────────────────────────────────

/**
 * Disconnects from the current chat room and performs cleanup.
 *
 * Steps:
 * 1. If not connected (no currentRoomId), returns immediately.
 * 2. Removes own presence node from Firebase.
 * 3. Reads the other participant's presence node.
 * 4. If other participant is NOT present → deletes the entire room node.
 * 5. If other participant IS present → updates room status to "ended".
 * 6. Clears all internal state (roomId, chatKey, role, listeners).
 *
 * Errors during disconnect are logged but not propagated (graceful cleanup).
 *
 * @returns void
 */
export async function disconnect(): Promise<void> {
  if (!currentRoomId) {
    return;
  }

  const roomId = currentRoomId;
  const role = currentRole;

  try {
    // Determine own and other presence paths
    const ownRole = role;
    const otherRole: ParticipantRole = role === 'creator' ? 'joiner' : 'creator';

    const ownPresenceRef = ref(database, `/easyteam/rooms/${roomId}/presence/${ownRole}`);
    const otherPresenceRef = ref(database, `/easyteam/rooms/${roomId}/presence/${otherRole}`);

    // Remove own presence node
    await remove(ownPresenceRef);

    // Check if the other participant is still present
    const otherSnapshot = await get(otherPresenceRef);

    if (!otherSnapshot.exists() || otherSnapshot.val() === null) {
      // Both participants are gone — delete the entire room
      const roomRef = ref(database, `/easyteam/rooms/${roomId}`);
      await remove(roomRef);
    } else {
      // Other participant is still present — mark session as ended
      const statusRef = ref(database, `/easyteam/rooms/${roomId}/meta/status`);
      await set(statusRef, 'ended');
    }
  } catch (error) {
    // Graceful cleanup: log error but do not propagate
    console.error('[EasyTeam] Error during disconnect:', error);
  } finally {
    // Clear all internal state regardless of success/failure
    currentRoomId = null;
    currentChatKey = null;
    currentRole = null;

    // Unsubscribe all active listeners
    for (const unsub of unsubscribeListeners) {
      try {
        unsub();
      } catch {
        // Ignore errors from unsubscribe calls
      }
    }
    unsubscribeListeners.length = 0;
  }
}

// ─── Real-Time Listeners ────────────────────────────────────────────────────

/**
 * Listens for new messages in the current chat room.
 *
 * Subscribes to `onChildAdded` on the messages node, ordered by timestamp.
 * For each new message, decodes the base64 data, decrypts it using the chat key,
 * and invokes the callback with a DecryptedMessage object.
 *
 * Sets `isMine` based on whether the message sender matches the current role.
 * If decryption fails for a message, displays "[decryption error]" as the text.
 *
 * The unsubscribe function is stored so disconnect() can clean up.
 *
 * @param callback - Called with each new decrypted message
 * @returns Unsubscribe function to stop listening
 */
export function onMessage(callback: (msg: DecryptedMessage) => void): () => void {
  if (!currentRoomId || !currentChatKey || !currentRole) {
    // Return a no-op unsubscribe if not connected
    return () => {};
  }

  const roomId = currentRoomId;
  const chatKey = currentChatKey;
  const role = currentRole;

  const messagesRef = ref(database, `/easyteam/rooms/${roomId}/messages`);
  const messagesQuery = query(messagesRef, orderByChild('ts'));

  let active = true;
  let pendingMessages = Promise.resolve();
  const unsubscribe = onChildAdded(messagesQuery, (snapshot) => {
    pendingMessages = pendingMessages.then(async () => {
      if (!active) return;
      const data = snapshot.val();
      if (!data) return;

      let text: string;
      try {
        text = await decryptMessage(data.data, chatKey);
      } catch {
        text = '[decryption error]';
      }

      const message: DecryptedMessage = {
        id: snapshot.key || '',
        text,
        sender: data.sender,
        timestamp: data.ts || 0,
        isMine: data.sender === role,
      };

      if (active) callback(message);
    }).catch((error) => {
      console.error('[EasyTeam] Error processing message:', error);
    });
  });

  // Store unsubscribe for cleanup during disconnect
  const unsubscribeSafely = () => {
    active = false;
    unsubscribe();
  };
  unsubscribeListeners.push(unsubscribeSafely);

  return unsubscribeSafely;
}

/**
 * Listens for presence changes of the other participant.
 *
 * Subscribes to the other participant's presence node via `onValue`.
 * Calls callback(true) when the other participant is present,
 * callback(false) when they are not.
 *
 * The unsubscribe function is stored so disconnect() can clean up.
 *
 * @param callback - Called with the online status of the other participant
 * @returns Unsubscribe function to stop listening
 */
export function onPresenceChange(callback: (online: boolean) => void): () => void {
  if (!currentRoomId || !currentRole) {
    return () => {};
  }

  const roomId = currentRoomId;
  const otherRole: ParticipantRole = currentRole === 'creator' ? 'joiner' : 'creator';

  const presenceRef = ref(database, `/easyteam/rooms/${roomId}/presence/${otherRole}`);

  const unsubscribe = onValue(presenceRef, (snapshot) => {
    const isOnline = snapshot.exists() && snapshot.val() === true;
    callback(isOnline);
  });

  // Store unsubscribe for cleanup during disconnect
  unsubscribeListeners.push(unsubscribe);

  return unsubscribe;
}

/**
 * Listens for room status changes (waiting, active, ended).
 *
 * Subscribes to the room's meta/status node via `onValue`.
 * Calls the callback with the new status value whenever it changes.
 *
 * The unsubscribe function is stored so disconnect() can clean up.
 *
 * @param callback - Called with the new room status
 * @returns Unsubscribe function to stop listening
 */
export function onRoomStatusChange(callback: (status: RoomStatus) => void): () => void {
  if (!currentRoomId) {
    return () => {};
  }

  const roomId = currentRoomId;

  const statusRef = ref(database, `/easyteam/rooms/${roomId}/meta/status`);

  const unsubscribe = onValue(statusRef, (snapshot) => {
    if (snapshot.exists()) {
      const status = snapshot.val() as RoomStatus;
      callback(status);
    } else {
      callback('ended');
    }
  }, (error) => {
    console.error('[EasyTeam] Room status listener failed:', error);
    callback('ended');
  });

  // Store unsubscribe for cleanup during disconnect
  unsubscribeListeners.push(unsubscribe);

  return unsubscribe;
}

// ─── Connection Status ──────────────────────────────────────────────────────

/**
 * Returns whether there is an active room connection.
 * True if currently connected to a chat room, false otherwise.
 */
export function isConnected(): boolean {
  return currentRoomId !== null;
}
