import * as notificationService from './notifications.service.js';

function handleError(res, error) {
  console.error('Notifications API error:', error.message);

  return res.status(error.statusCode || 500).json({
    message: error.statusCode ? error.message : 'Internal server error.',
  });
}

export async function getMyNotifications(req, res) {
  try {
    const notifications = await notificationService.getMyNotifications(
      req.user.organizationId,
      req.user.userId,
      req.query
    );

    return res.status(200).json({
      notifications,
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function getMyUnreadCount(req, res) {
  try {
    const unreadCount = await notificationService.getMyUnreadCount(
      req.user.organizationId,
      req.user.userId
    );

    return res.status(200).json({
      unreadCount,
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function markAsRead(req, res) {
  try {
    const notification = await notificationService.markAsRead(
      req.user.organizationId,
      req.user.userId,
      req.params.id
    );

    return res.status(200).json({
      message: 'Notification marked as read.',
      notification,
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function markAllAsRead(req, res) {
  try {
    const result = await notificationService.markAllAsRead(
      req.user.organizationId,
      req.user.userId
    );

    return res.status(200).json({
      message: 'Notifications marked as read.',
      updatedCount: result.updatedCount,
    });
  } catch (error) {
    return handleError(res, error);
  }
}
