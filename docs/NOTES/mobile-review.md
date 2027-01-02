# Mobile app review checklist

Run these before you finish the mobile app work.

- Type check passes: `npm run typecheck` in `apps/mobile`.
- Tab bar: Home, Explore, My Learning, Notifications, Profile.
- Deep links open: `ednori://courses` and `ednori://quiz/{courseId}`.
- Downloads screen lists and deletes offline files.
- Notification settings screen shows local reminder and permission status.
- Notification list opens a detail screen for each item; unknown server linkPaths open the detail instead of an unmatched route.
- Notification detail screen shows the notification kind, title, body and time.
- Course and lesson screens show the enrolled and learning states.
- Signed-out route redirects to login.
- Error and empty states appear where the server API is not available.
