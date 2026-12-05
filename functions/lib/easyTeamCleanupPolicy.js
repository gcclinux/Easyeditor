"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isIdleRoom = isIdleRoom;
function isIdleRoom(room, cutoff) {
    if (typeof room !== 'object' || room === null || !('meta' in room))
        return false;
    const meta = room.meta;
    if (typeof meta !== 'object' || meta === null || !('lastActivity' in meta))
        return false;
    return typeof meta.lastActivity === 'number' && meta.lastActivity <= cutoff;
}
//# sourceMappingURL=easyTeamCleanupPolicy.js.map