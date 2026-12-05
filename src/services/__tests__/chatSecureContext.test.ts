import { createRoom, EasyTeamSecureContextError, getCurrentRoomId, joinRoom } from '../chatService';
import { ensureFirebaseUser } from '../firebase';

jest.mock('../firebase', () => ({ database: {}, ensureFirebaseUser: jest.fn() }));

it('rejects room creation and joining before authentication when Web Crypto is unavailable', async () => {
  const descriptor = Object.getOwnPropertyDescriptor(crypto, 'subtle');
  Object.defineProperty(crypto, 'subtle', { value: undefined, configurable: true });
  try {
    await expect(createRoom()).rejects.toBeInstanceOf(EasyTeamSecureContextError);
    await expect(joinRoom('A'.repeat(43))).rejects.toBeInstanceOf(EasyTeamSecureContextError);
    expect(ensureFirebaseUser).not.toHaveBeenCalled();
    expect(getCurrentRoomId()).toBeNull();
  } finally {
    if (descriptor) Object.defineProperty(crypto, 'subtle', descriptor);
    else Reflect.deleteProperty(crypto, 'subtle');
  }
});
