import * as notificationQueries from './notifications.queries.js';

export async function getMyNotifications(organizationId, userId, query = {}) {
  const limit = Number(query.limit ?? 20);
  const offset = Number(query.offset ?? 0);

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    const error = new Error('Limit must be between 1 and 100.');
    error.statusCode = 400;
    throw error;
  }

  if (!Number.isInteger(offset) || offset < 0) {
    const error = new Error('Offset must be zero or greater.');
    error.statusCode = 400;
    throw error;
  }

  const notifications = await notificationQueries.getNotifications(
    organizationId,
    userId,
    limit,
    offset
  );

  return notifications;
}

export async function getMyUnreadCount(organizationId, userId) {
  return notificationQueries.getUnreadCount(organizationId, userId);
}

export async function markAsRead(organizationId, userId, notificationId) {
  const id = Number(notificationId);

  if (!Number.isInteger(id) || id < 1) {
    const error = new Error('Invalid notification ID.');
    error.statusCode = 400;
    throw error;
  }

  const notification = await notificationQueries.markNotificationAsRead(organizationId, userId, id);

  if (!notification) {
    const error = new Error('Notification not found.');
    error.statusCode = 404;
    throw error;
  }

  return notification;
}

export async function markAllAsRead(organizationId, userId) {
  const updatedCount = await notificationQueries.markAllNotificationsAsRead(organizationId, userId);

  return { updatedCount };
}
