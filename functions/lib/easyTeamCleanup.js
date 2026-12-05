"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cleanupEasyTeamRooms = void 0;
const app_1 = require("firebase-admin/app");
const database_1 = require("firebase-admin/database");
const scheduler_1 = require("firebase-functions/v2/scheduler");
const easyTeamCleanupPolicy_1 = require("./easyTeamCleanupPolicy");
const DATABASE_URL = 'https://easyeditor-app-rtdb.firebaseio.com';
const IDLE_TIMEOUT_MS = 10 * 60 * 1000;
exports.cleanupEasyTeamRooms = (0, scheduler_1.onSchedule)({ schedule: '* * * * *', region: 'us-central1' }, async () => {
    const app = (0, app_1.getApps)().find(existing => existing.name === 'easyteam-cleanup')
        || (0, app_1.initializeApp)({ databaseURL: DATABASE_URL }, 'easyteam-cleanup');
    const cutoff = Date.now() - IDLE_TIMEOUT_MS;
    const rooms = (0, database_1.getDatabase)(app).ref('easyteam/rooms');
    const snapshot = await rooms.orderByChild('meta/lastActivity').endAt(cutoff).limitToFirst(100).get();
    const removals = [];
    snapshot.forEach(room => {
        removals.push(room.ref.transaction(current => {
            // A transaction can initially see an empty local cache; null forces a server retry.
            if (current === null)
                return null;
            return (0, easyTeamCleanupPolicy_1.isIdleRoom)(current, cutoff) ? null : undefined;
        }));
    });
    await Promise.all(removals);
});
//# sourceMappingURL=easyTeamCleanup.js.map