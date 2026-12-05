import { webcrypto } from 'node:crypto';
import { TextDecoder, TextEncoder } from 'node:util';
import { decryptMessage, encryptMessage, generateChatKey, isValidChatKey } from '../chatService';

jest.mock('../firebase', () => ({ database: {}, ensureFirebaseUser: jest.fn() }));

beforeAll(() => {
  Object.defineProperty(globalThis, 'TextEncoder', { value: TextEncoder, configurable: true });
  Object.defineProperty(globalThis, 'TextDecoder', { value: TextDecoder, configurable: true });
  Object.assign(crypto.subtle, {
    importKey: webcrypto.subtle.importKey.bind(webcrypto.subtle),
    encrypt: webcrypto.subtle.encrypt.bind(webcrypto.subtle),
    decrypt: webcrypto.subtle.decrypt.bind(webcrypto.subtle),
  });
  crypto.getRandomValues = webcrypto.getRandomValues.bind(webcrypto);
});

it('round-trips messages with a random secure key and fresh nonces', async () => {
  const key = generateChatKey();
  expect(isValidChatKey(key)).toBe(true);
  expect(isValidChatKey('Ab3xY9')).toBe(false);
  const first = await encryptMessage('Hello 🌍', key);
  const second = await encryptMessage('Hello 🌍', key);
  expect(first).not.toBe(second);
  await expect(decryptMessage(first, key)).resolves.toBe('Hello 🌍');
});

it('rejects modified ciphertext and a different key', async () => {
  const key = generateChatKey();
  const encrypted = await encryptMessage('message', key);
  const bytes = Uint8Array.from(atob(encrypted), character => character.charCodeAt(0));
  bytes[bytes.length - 1] ^= 1;
  const modified = btoa(String.fromCharCode(...bytes));
  await expect(decryptMessage(modified, key)).rejects.toThrow();
  await expect(decryptMessage(encrypted, generateChatKey())).rejects.toThrow();
});
