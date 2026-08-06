# CyberBull Architecture

## Frontend
- React + TypeScript + Vite single-page application.
- Route-level pages under src/pages.
- Shared UI primitives under src/components/ui.
- Domain components under src/components/feed, src/components/messaging, src/components/communities, and src/components/notifications.

## State and Context
- AuthContext: Firebase auth state, profile hydration, role checks.
- SettingsContext: global platform configuration from settings/* Firestore docs.
- LanguageContext: localization state based on profile and global settings.
- ToastContext: success/failure feedback queue for async actions.

## Service Layer
- src/services/* encapsulates Firestore/Auth operations.
- Page components consume service functions and listeners.
- Realtime paths use onSnapshot subscription helpers to keep pages in sync.

## Firebase
- Authentication for identity and sensitive account operations.
- Firestore for users, communities, feed, messaging, moderation, and settings.
- Storage for post media uploads.

## Security and Role Model
- Roles: student, teacher, moderator, admin, owner.
- Rules enforce owner/admin-only controls and scoped moderation writes.
- User-scoped collections (userSettings, notificationSettings) are user-owned.
