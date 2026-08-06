# Setup Guide

## Prerequisites
- Node.js 20+
- npm 10+
- Firebase project with Auth, Firestore, and Storage enabled

## Environment Variables
Create .env with:
- VITE_FIREBASE_API_KEY
- VITE_FIREBASE_AUTH_DOMAIN
- VITE_FIREBASE_PROJECT_ID
- VITE_FIREBASE_STORAGE_BUCKET
- VITE_FIREBASE_MESSAGING_SENDER_ID
- VITE_FIREBASE_APP_ID

## Install and Run
1. npm install
2. npm run dev
3. npm run test

## Firebase Rules and Indexes
1. firebase deploy --only firestore:rules,storage
2. firebase deploy --only firestore:indexes
