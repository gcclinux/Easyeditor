import { deleteApp, initializeApp } from 'firebase/app';
import { connectDatabaseEmulator, get, getDatabase, onDisconnect, ref, runTransaction, serverTimestamp, set, update } from 'firebase/database';

const projectId = 'demo-easyeditor';
const roomId = 'a'.repeat(64);

function client(name: string, uid?: string) {
  const app = initializeApp({ projectId, databaseURL: 'https://easyeditor-app-rtdb.firebaseio.com' }, name);
  const database = getDatabase(app);
  connectDatabaseEmulator(database, '127.0.0.1', 9000, uid ? { mockUserToken: { sub: uid, user_id: uid } } : undefined);
  return { app, database };
}

describe('isolated database rules', () => {
  const alice = client('alice', 'alice');
  const bob = client('bob', 'bob');
  const eve = client('eve', 'eve');
  const anonymous = client('anonymous');
  const roomPath = `easyteam/rooms/${roomId}`;

  afterAll(async () => {
    await Promise.all([alice, bob, eve, anonymous].map(({ app }) => deleteApp(app)));
  });

  it('only lets the creator and the claimed participant access the room', async () => {
    await expect(set(ref(anonymous.database, roomPath), {})).rejects.toThrow();
    await set(ref(alice.database, roomPath), {
      creatorUid: 'alice',
      meta: { status: 'waiting', participantCount: 1, createdAt: serverTimestamp(), lastActivity: serverTimestamp() },
    });
    await onDisconnect(ref(alice.database, `${roomPath}/presence/creator`)).remove();
    await set(ref(alice.database, `${roomPath}/presence/creator`), true);
    await expect(get(ref(eve.database, roomPath))).rejects.toThrow();
    const claim = await runTransaction(ref(bob.database, `${roomPath}/joinerUid`), value => value === null ? 'bob' : undefined);
    expect(claim.committed).toBe(true);
    await expect(get(ref(bob.database, roomPath))).resolves.toBeDefined();
    await expect(runTransaction(ref(eve.database, `${roomPath}/joinerUid`), value => value === null ? 'eve' : undefined))
      .resolves.toMatchObject({ committed: false });
    await update(ref(bob.database, `${roomPath}/meta`), { status: 'active', participantCount: 2, lastActivity: serverTimestamp() });
    await expect(set(ref(eve.database, `${roomPath}/messages/one`), {
      data: 'ciphertext', sender: 'joiner', ts: serverTimestamp(),
    })).rejects.toThrow();
    await expect(set(ref(alice.database, `${roomPath}/presence/joiner`), true)).rejects.toThrow();
    await expect(set(ref(alice.database, `${roomPath}/messages/spoof`), {
      data: 'ciphertext', sender: 'joiner', ts: serverTimestamp(),
    })).rejects.toThrow();
    await expect(set(ref(alice.database, `${roomPath}/messages/extra`), {
      data: 'ciphertext', sender: 'creator', ts: serverTimestamp(), extra: true,
    })).rejects.toThrow();
    await update(ref(bob.database, roomPath), {
      'messages/one': { data: 'ciphertext', sender: 'joiner', ts: serverTimestamp() },
      'meta/lastActivity': serverTimestamp(),
    });
    await expect(set(ref(alice.database, `${roomPath}/messages/one`), {
      data: 'tampered', sender: 'creator', ts: serverTimestamp(),
    })).rejects.toThrow();
    await set(ref(alice.database, roomPath), null);
  });

  it('only allows one concurrent joiner', async () => {
    const path = `easyteam/rooms/${'b'.repeat(64)}`;
    await set(ref(alice.database, path), {
      creatorUid: 'alice',
      meta: { status: 'waiting', participantCount: 1, createdAt: serverTimestamp(), lastActivity: serverTimestamp() },
    });
    const results = await Promise.allSettled([
      runTransaction(ref(bob.database, `${path}/joinerUid`), value => value === null ? 'bob' : undefined),
      runTransaction(ref(eve.database, `${path}/joinerUid`), value => value === null ? 'eve' : undefined),
    ]);
    expect(results.filter(result => result.status === 'fulfilled' && result.value.committed)).toHaveLength(1);
    await set(ref(alice.database, path), null);
  });

  it('prevents anonymous reads and cross-user changes to analytics', async () => {
    const path = 'analytics/sessions/session1';
    await expect(set(ref(anonymous.database, path), { owner: 'alice' })).rejects.toThrow();
    await set(ref(alice.database, path), { owner: 'alice', timestamp: 1 });
    await expect(get(ref(alice.database, path))).rejects.toThrow();
    await expect(set(ref(bob.database, path), { owner: 'bob', timestamp: 2 })).rejects.toThrow();
    await update(ref(alice.database, path), { duration: 10 });
  });
});
