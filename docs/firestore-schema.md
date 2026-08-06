# Firestore Schema Overview

## Core Identity
- users/{uid}
- userProfiles/{uid}
- profileSettings/{uid}
- userSettings/{uid}
- notificationSettings/{uid}

## School and Community
- schoolRequests/{requestId}
- schools/{schoolId}
- communities/{communityId}
- communityMembers/{communityId:uid}
- communityJoinRequests/{requestId}
- communityBans/{communityId:uid}
- communityMutes/{communityId:uid}

## Feed and Media
- posts/{postId}
- comments/{commentId}
- likes/{postId:uid}
- media/{mediaId}
- postPins/{communityId:postId}

## Messaging and Contacts
- contacts/{pairId}
- contactRequests/{requestId}
- conversations/{conversationId}
- messages/{messageId}
- blockedUsers/{blockerUid:blockedUid}

## Moderation and Admin
- reports/{reportId}
- moderationLogs/{logId}
- impersonationSessions/{ownerUid:targetUid}
- settings/{docId}

## Notifications
- notifications/{notificationId}
