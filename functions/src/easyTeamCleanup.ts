import { getApps, initializeApp } from 'firebase-admin/app';
import { getDatabase } from 'firebase-admin/database';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { isIdleRoom } from './easyTeamCleanupPolicy';

const DATABASE_URL = 'https://easyeditor-app-rtdb.firebaseio.com';
const IDLE_TIMEOUT_MS = 10 * 60 * 1000;

export const cleanupEasyTeamRooms = onSchedule(
  { schedule: '* * * * *', region: 'us-central1' },
  async () => {
    const app = getApps().find(existing => existing.name === 'easyteam-cleanup')
      || initializeApp({ databaseURL: DATABASE_URL }, 'easyteam-cleanup');
    const cutoff = Date.now() - IDLE_TIMEOUT_MS;
    const rooms = getDatabase(app).ref('easyteam/rooms');
    const snapshot = await rooms.orderByChild('meta/lastActivity').endAt(cutoff).limitToFirst(100).get();
    const removals: Promise<unknown>[] = [];
    snapshot.forEach(room => {
      removals.push(room.ref.transaction(current => {
        // A transaction can initially see an empty local cache; null forces a server retry.
        if (current === null) return null;
        return isIdleRoom(current, cutoff) ? null : undefined;
      }));
    });
    await Promise.all(removals);
  }
);
