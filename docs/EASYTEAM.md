# EasyTeam — Ephemeral Team collaboration

EasyTeam is an ephemeral, two-person chat feature. Messages are encrypted on each device using a shared 256-bit key before they are stored in Firebase.

---

## Overview

EasyTeam provides a secure, temporary collaboration channel between two EasyEditor users. The design principles are:

- **End-to-end encrypted** — Messages are encrypted on the sender's device and decrypted on the receiver's device. Firebase only ever stores ciphertext.
- **Ephemeral** — Explicit disconnect attempts to delete the room when both participants have left. A scheduled cleanup removes rooms after 10 minutes of inactivity.
- **No sign-up required** — Firebase anonymous authentication identifies each participant; the shared key must also be kept private.
- **Minimal footprint** — The feature is additive; it does not modify any existing EasyEditor module or configuration.

---

## How to Use

### Creating a Team

1. Click the **EasyTeam** button (users icon) in the navigation bar.
2. The EasyTeam panel slides in from the right side.
3. Click **"Create Team"**.
4. A unique 43-character key is generated and displayed.
5. Share this key with your team partner through a trusted channel.
6. The panel shows "Waiting for partner to join..." until the other user connects.

### Joining a Team

1. Click the **EasyTeam** button in the navigation bar.
2. Enter the 43-character key that was shared with you.
3. Click **"Join"**.
4. If the key is valid and the team has space, the session becomes active immediately.

### During a Session

- Type your message in the input field and click **Send** (or press Enter).
- Messages are encrypted before sending and decrypted on receipt — all in real time.
- The panel header shows the current team key and status (Active / Connected).
- You can see when your partner is connected or disconnected via status indicators.
- Messages you send appear on the right; messages you receive appear on the left.
- The message list auto-scrolls to the newest message.

### Ending a Session

- Click **"End Chat"** to disconnect from the team.
- When either participant disconnects, the other receives a notification that their partner has left.
- When both participants have disconnected normally, the app attempts to delete the room.
- Rooms are removed after 10 minutes without a join or message, including active rooms. Cleanup runs periodically, so actual deletion may occur later.
- Both participants must use an updated EasyEditor version; older six-character sessions are not compatible.

---

## Technical Details

### Secure connection required

Both participants need a secure context for Web Crypto. On the machine running
EasyEditor, `http://localhost:3024` works; on another device, use HTTPS with a
certificate trusted by that device and valid for the server address. A plain
HTTP LAN address such as `http://192.168.1.120:3024` cannot encrypt or decrypt
EasyTeam messages.

For Vite development, see [HTTPS Setup Guide](./HTTPS-SETUP-GUIDE.md). The Docker
image serves HTTP, so remote Docker access needs an HTTPS reverse proxy with a
trusted certificate. Do not rely on self-signed development certificates for
production; both the certificate and the application server must be trusted.
Tauri development uses HTTP on localhost, which browsers treat as a secure
context; stop any other server using port 3024 before starting Tauri. To run
the HTTPS web server alongside it, start the web server with
`npm run server -- --port 3025` and access it on port 3025. OAuth providers may
require their development redirect URLs to be configured for that port.

### Firebase configuration

EasyTeam and opt-in analytics use the `easyedit-cloud` Firebase project and its
`easyeditor-app-rtdb` database. Set `VITE_EASYEDITOR_FIREBASE_API_KEY` and
`VITE_EASYEDITOR_FIREBASE_APP_ID` to the public Firebase web-app configuration
before building. See `.env.example` for local development. Vite embeds these
values at build time; runtime environment variables do not change a built app.

Docker builds accept the same names as build arguments. The Docker publishing
workflow reads them from GitHub Actions repository variables of those names.
These are public client identifiers, not service-account credentials. Do not
put private keys or other secrets in Vite variables or Docker build arguments.

Anonymous Firebase Authentication must be enabled. For this named database,
deploy the tested rules and scheduled cleanup separately:

```shell
firebase database:set /.settings/rules database.rules.json --project easyedit-cloud --instance easyeditor-app-rtdb
npm --prefix functions run build
firebase deploy --only functions:easyeditor:cleanupEasyTeamRooms --project easyedit-cloud
```

### Encryption

EasyTeam uses Web Crypto in a secure browser context:

| Parameter | Value |
|:---|:---|
| Algorithm | AES-256-GCM |
| Key | 256 random bits, encoded as 43 URL-safe base64 characters |
| Nonce | 96 random bits per message |
| Payload | Base64-encoded nonce and authenticated ciphertext |

### Team ID Derivation

Room IDs are full SHA-256 hashes of the chat key; the key itself is not stored in the database path.

### Data Flow

**Sending a message:**

```
plaintext → AES-GCM encrypt → base64 encode → Firebase RTDB
```

**Receiving a message:**

```
Firebase RTDB → base64 decode → AES-GCM decrypt and verify → plaintext
```

### Firebase Realtime Database Structure

```
easyteam/
└── rooms/
    └── {roomId}/
        ├── creatorUid: <anonymous Firebase UID>
        ├── joinerUid: <anonymous Firebase UID, once claimed>
        ├── meta/
        │   ├── status: "waiting" | "active" | "ended"
        │   ├── createdAt: <server_timestamp>
        │   ├── lastActivity: <server_timestamp>
        │   └── participantCount: 1 | 2
        ├── presence/
        │   ├── creator: true | null
        │   └── joiner: true | null
        └── messages/
            └── {pushId}/
                ├── data: "<base64_encrypted_string>"
                ├── sender: "creator" | "joiner"
                └── ts: <server_timestamp>
```

### Ephemeral Behaviour

EasyTeam uses a multi-layer cleanup strategy:

1. **`onDisconnect` handlers** — Each participant registers a Firebase `onDisconnect().remove()` handler on their presence node. If the client drops unexpectedly (network loss, browser close), Firebase's server automatically removes the presence entry.

2. **Client-side cleanup** — When a participant explicitly leaves:
   - Their presence node is removed.
   - If both participants are gone, the entire team node is deleted.
   - If the other participant is still present, the team status is set to "ended".

3. **Scheduled Cloud Function** (`cleanupEasyTeamRooms`) — Runs every minute and transactionally deletes up to 100 rooms that have been idle for at least 10 minutes. Scheduling delays or a backlog may delay deletion.

### Connection State Management

- A presence indicator is maintained for each participant using Firebase's `onDisconnect` API.
- When a partner disconnects, the panel displays a notification ("Partner has left the session").
- Firebase's SDK reconnects after network interruptions, but presence may remain offline after reconnection; ending and recreating the session can be necessary.

### Security Model

| Aspect | Approach |
|:---|:---|
| Message confidentiality and integrity | AES-256-GCM; holders of the key can decrypt and create messages |
| Team access control | Firebase rules restrict reads to the creator and one claimed participant; a person with the room path can claim an empty slot |
| Authentication | Firebase anonymous authentication, without a user sign-up |
| Data at rest | Only encrypted ciphertext stored in Firebase; plaintext never persists |
| Data deletion | Client cleanup and scheduled idle-room deletion; service backups may have separate retention policies |

### Error Handling

All errors within EasyTeam are isolated and do not affect other EasyEditor features:

- Invalid key format → client-side validation before any Firebase call
- Team unavailable → the server may return a permission error without revealing whether the room exists
- Team full (2 participants max) → localized error message
- Encryption/decryption failure → rejected message or decryption error shown
- Network disconnection → Firebase SDK reconnects; presence recovery is not guaranteed
- Unexpected errors → React Error Boundary prevents crashes from propagating

---

## Supported Locales

EasyTeam is fully localized in all 6 languages supported by EasyEditor:

| Locale Code | Language |
|:---|:---|
| `en` | English |
| `de` | German (Deutsch) |
| `es` | Spanish (Español) |
| `nl` | Dutch (Nederlands) |
| `pl` | Polish (Polski) |
| `pt-br` | Brazilian Portuguese (Português do Brasil) |

All UI text — labels, buttons, status messages, and error notifications — is translated via the `easyteam.*` namespace in each locale file under `src/i18n/locales/`. When the application language is changed, the EasyTeam panel updates all displayed text immediately without requiring a reload.

---

## Theming

EasyTeam is fully integrated with EasyEditor's theme system:

- All colours, fonts, spacing, and border styles use the application's existing CSS variables (e.g., `--bg-dropdown`, `--color-text-dropdown`, `--border-color`).
- When the user switches between dark and light mode, the EasyTeam panel updates automatically — no page refresh required.
- The panel follows the same layout patterns, component sizing, and visual hierarchy used by the EasyAI panel.
- Message bubbles use theme-aware colours for sent (right-aligned) and received (left-aligned) messages.

---

## Feature Flag

EasyTeam is controlled by the `EASY_TEAM` feature flag in `src/config/features.ts`:

```typescript
export const FEATURES = {
  EASY_NOTES: true,
  EASY_TEAM: true,   // Set to false to disable EasyTeam entirely
} as const;
```

When the flag is set to `false`:
- The EasyTeam button is hidden from the navigation bar.
- The panel component is not rendered.
- No Firebase listeners or connections are established.

---

## File Structure

```
src/
├── components/
│   └── easyteam/
│       ├── EasyTeamPanel.tsx      # Main sliding panel component
│       ├── EasyTeamPanel.css      # Panel styles (CSS variables)
│       ├── ChatView.tsx           # Message list + input area
│       ├── LobbyView.tsx          # Create/Join team UI
│       └── MessageBubble.tsx      # Individual message display
├── services/
│   ├── chatService.ts            # Firebase RTDB operations + encryption
│   └── chatService.types.ts      # TypeScript interfaces and types
├── config/
│   └── features.ts               # EASY_TEAM flag
└── i18n/
    └── locales/
        ├── en.json               # easyteam.* keys (English)
        ├── de.json               # easyteam.* keys (German)
        ├── es.json               # easyteam.* keys (Spanish)
        ├── nl.json               # easyteam.* keys (Dutch)
        ├── pl.json               # easyteam.* keys (Polish)
        └── pt-br.json            # easyteam.* keys (Brazilian Portuguese)
```
