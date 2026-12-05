import { webcrypto } from 'node:crypto';
import { TextDecoder, TextEncoder } from 'node:util';
import { onChildAdded } from 'firebase/database';
import { createRoom, disconnect, encryptMessage, onMessage } from '../chatService';

jest.mock('../firebase', () => ({ database: {}, ensureFirebaseUser: jest.fn().mockResolvedValue('creator') }));
jest.mock('firebase/database', () => ({
  ref: jest.fn(() => ({})),
  set: jest.fn().mockResolvedValue(undefined),
  remove: jest.fn().mockResolvedValue(undefined),
  get: jest.fn().mockResolvedValue({ exists: () => false }),
  serverTimestamp: jest.fn(),
  onDisconnect: jest.fn(() => ({ remove: jest.fn().mockResolvedValue(undefined) })),
  query: jest.fn(() => ({})),
  orderByChild: jest.fn(),
  onChildAdded: jest.fn(() => jest.fn()),
}));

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

it('delivers messages in database order even when decryption is slow', async () => {
  const { chatKey } = await createRoom();
  const ciphertext = await Promise.all(['first', 'second'].map(text => encryptMessage(text, chatKey)));
  const actualDecrypt = crypto.subtle.decrypt.bind(crypto.subtle);
  let releaseFirst!: () => void;
  const firstReady = new Promise<void>(resolve => { releaseFirst = resolve; });
  const decrypt = jest.spyOn(crypto.subtle, 'decrypt').mockImplementation(async (...args) => {
    await firstReady;
    return actualDecrypt(...args);
  });
  const received = jest.fn();
  onMessage(received);
  const listener = jest.mocked(onChildAdded).mock.calls[0][1];
  if (typeof listener !== 'function') throw new Error('Missing message listener');
  for (const [index, data] of ciphertext.entries()) {
    listener({ key: String(index), val: () => ({ data, sender: 'joiner', ts: index }) } as never, null);
  }
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(decrypt).toHaveBeenCalledTimes(1);
  releaseFirst();
  for (let i = 0; i < 50 && received.mock.calls.length < 2; i++) {
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  expect(received.mock.calls.map(([message]) => message.text)).toEqual(['first', 'second']);
  decrypt.mockRestore();
  await disconnect();
});
