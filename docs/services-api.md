# Service and API Documentation

## Auth and Account
- authService.loginWithIdentity
- authService.registerCyberBullAccount
- authService.sendCurrentUserVerificationEmail
- authService.changeCurrentUserPassword
- authService.changeCurrentUserEmail
- authService.deleteCurrentAccount
- authService.exportCurrentUserData

## User and Profile
- userService.getUserProfile / updateUserProfile
- profileService.getPublicProfileView
- profileService.updateProfileSettings

## Settings
- settingsService.subscribeUserSettings
- settingsService.updateUserSettings
- settingsService.getStorageUsageEstimateMb
- settingsService.getBlockedUsersForSettings / unblockUserFromSettings
- settingsService.getConnectedSchools / addConnectedSchool / removeConnectedSchool

## Feed
- postService.createPost
- postService.subscribePostsFeed
- postService.subscribeCommunityPosts
- postService.subscribeComments

## Messaging
- messagingService.subscribeConversations
- messagingService.subscribeMessages
- messagingService.sendMessage

## Communities and Moderation
- communityService.subscribeCommunities
- communityService.subscribeCommunityJoinRequests
- moderationService.submitReport
- moderationService.updateReportStatus
- moderationService.subscribeCommunityReports
- moderationService.subscribeModerationLogs

## Admin
- adminService.subscribePlatformStats
- adminService.getOwnerSearchResult
- adminService.setMaintenanceMode
- adminService.createPlatformAnnouncement
