# Deployment Guide

## Build
1. npm ci
2. npm run build

## Deploy Frontend
- Use Firebase Hosting or static hosting provider.
- Ensure SPA fallback to index.html is enabled.

## Deploy Firebase Configuration
1. Deploy firestore.rules.
2. Deploy storage.rules.
3. Deploy firestore.indexes.json.

## Post-Deployment Validation
1. Log in with student and owner accounts.
2. Validate protected routes.
3. Validate settings persistence and sensitive auth operations.
4. Validate feed, messaging, and moderation realtime updates.
5. Validate toasts and retry behavior for failed actions.
