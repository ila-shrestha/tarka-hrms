import { many, one, pool } from '../../utils/query.js';
// Get notifications belonging to one user in one organization.
export async function getNotifications(organizationId, userId, limit = 20, offset = 0) {
  return many(
    `SELECT
       id, organization_id, user_id, type, title, message,
       related_type, related_id, is_read, read_at, created_at
     FROM notifications
     WHERE organization_id = $1
       AND user_id = $2
     ORDER BY created_at DESC, id DESC
     LIMIT $3 OFFSET $4`,
    [organizationId, userId, limit, offset]
  );
}

// Count unread notifications for one user.
export async function getUnreadCount(organizationId, userId) {
  const result = await one(
    `SELECT COUNT(*)::INTEGER AS unread_count
     FROM notifications
     WHERE organization_id = $1
       AND user_id = $2
       AND is_read = FALSE`,
    [organizationId, userId]
  );

  return result.unreadCount;
}

// Mark one notification as read.
// The organization and user filters prevent access to another user's notification.
export async function markNotificationAsRead(organizationId, userId, notificationId) {
  return one(
    `UPDATE notifications
     SET is_read = TRUE,
         read_at = NOW()
     WHERE id = $1
       AND organization_id = $2
       AND user_id = $3
       AND is_read = FALSE
     RETURNING id, is_read, read_at`,
    [notificationId, organizationId, userId]
  );
}

// Mark all unread notifications belonging to one user as read.
export async function markAllNotificationsAsRead(organizationId, userId) {
  const result = await many(
    `UPDATE notifications
     SET is_read = TRUE,
         read_at = NOW()
     WHERE organization_id = $1
       AND user_id = $2
       AND is_read = FALSE
     RETURNING id`,
    [organizationId, userId]
  );

  return result.length;
}

// Create a notification for a user.
// The optional db argument allows it to use an existing transaction.
export function createNotification(
  organizationId,
  userId,
  { type, title, message, relatedType = null, relatedId = null },
  db = pool
) {
  return one(
    `INSERT INTO notifications (
         organization_id,
         user_id,
         type,
         title,
         message,
         related_type,
         related_id
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, user_id, type, title, message`,
    [organizationId, userId, type, title, message, relatedType, relatedId],
    db
  );
}
