import { withTransaction } from '../../utils/transaction.js';

import {
  getOfficeAnnouncements as queryOfficeAnnouncements,
  getOfficeAnnouncementById,
  createOfficeAnnouncement as queryCreateOfficeAnnouncement,
  updateOfficeAnnouncement as queryUpdateOfficeAnnouncement,
  cancelOfficeAnnouncement as queryCancelOfficeAnnouncement,
  getActiveOrganizationUsers
} from './office-announcements.queries.js';

import { createNotification } from '../notifications/notifications.queries.js';

const VALID_ANNOUNCEMENT_TYPES = [
  'holiday',
  'office_closure',
  'company_leave'
];

const VALID_STATUSES = ['active', 'cancelled'];

function createError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function validateAnnouncementId(id) {
  const announcementId = Number(id);

  if (!Number.isSafeInteger(announcementId) || announcementId <= 0) {
    throw createError(400, 'Invalid announcement ID');
  }

  return announcementId;
}

function validateAnnouncementInput(input) {
  const {
    title,
    description = null,
    announcementType,
    startDate,
    endDate
  } = input ?? {};

  if (typeof title !== 'string' || !title.trim()) {
    throw createError(400, 'Announcement title is required');
  }

  if (title.trim().length > 150) {
    throw createError(400, 'Announcement title cannot exceed 150 characters');
  }

  if (
    description !== null &&
    typeof description !== 'string'
  ) {
    throw createError(400, 'Description must be a string');
  }

  if (
    typeof announcementType !== 'string' ||
    !VALID_ANNOUNCEMENT_TYPES.includes(announcementType)
  ) {
    throw createError(400, 'Invalid announcement type');
  }

  const isValidDate = (value) => {
    if (
      typeof value !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
      return false;
    }

    const date = new Date(`${value}T00:00:00.000Z`);

    return (
      !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === value
    );
  };

  if (!isValidDate(startDate) || !isValidDate(endDate)) {
    throw createError(400, 'Valid start date and end date are required (YYYY-MM-DD)');
  }

  if (endDate < startDate) {
    throw createError(400, 'End date cannot be earlier than start date');
  }

  return {
    title: title.trim(),
    description: description?.trim() || null,
    announcementType,
    startDate,
    endDate
  };
}

function validateStatus(status) {
  if (status === undefined || status === null || status === '') {
    return null;
  }

  if (!VALID_STATUSES.includes(status)) {
    throw createError(400, 'Invalid announcement status');
  }

  return status;
}

function buildNotification(announcement, action) {
  const dateText = announcement.startDate === announcement.endDate
    ? announcement.startDate
    : `${announcement.startDate} to ${announcement.endDate}`;

  const messages = {
    created: {
      title: 'New office announcement',
      message: `${announcement.title} (${dateText}) has been announced.`
    },
    updated: {
      title: 'Office announcement updated',
      message: `${announcement.title} (${dateText}) has been updated.`
    },
    cancelled: {
      title: 'Office announcement cancelled',
      message: `${announcement.title} has been cancelled.`
    }
  };

  return messages[action];
}

async function notifyOrganizationUsers(client, organizationId, announcement, action) {
  const recipients = await getActiveOrganizationUsers(organizationId, client);
  const notification = buildNotification(announcement, action);

  for (const recipient of recipients) {
    await createNotification(
      organizationId,
      recipient.id,
      {
        type: 'office_announcement',
        title: notification.title,
        message: notification.message,
        relatedType: 'office_announcement',
        relatedId: announcement.id
      },
      client
    );
  }
}

export async function getOfficeAnnouncements(organizationId, status) {
  const normalizedStatus = validateStatus(status);

  return queryOfficeAnnouncements(organizationId, normalizedStatus);
}

export async function getOfficeAnnouncement(organizationId, id) {
  const announcementId = validateAnnouncementId(id);

  const announcement = await getOfficeAnnouncementById(
    organizationId,
    announcementId
  );

  if (!announcement) {
    throw createError(404, 'Office announcement not found');
  }

  return announcement;
}

export async function createOfficeAnnouncement(organizationId, userId, input) {
  const announcementInput = validateAnnouncementInput(input);

  return withTransaction(async (client) => {
    const announcement = await queryCreateOfficeAnnouncement(
      organizationId,
      userId,
      announcementInput,
      client
    );

    await notifyOrganizationUsers(
      client,
      organizationId,
      announcement,
      'created'
    );

    return announcement;
  });
}

export async function updateOfficeAnnouncement(
  organizationId,
  userId,
  id,
  input
) {
  const announcementId = validateAnnouncementId(id);
  const announcementInput = validateAnnouncementInput(input);

  return withTransaction(async (client) => {
    const existing = await getOfficeAnnouncementById(
      organizationId,
      announcementId,
      client
    );

    if (!existing) {
      throw createError(404, 'Office announcement not found');
    }

    if (existing.status !== 'active') {
      throw createError(400, 'Cancelled announcements cannot be updated');
    }

    const announcement = await queryUpdateOfficeAnnouncement(
      organizationId,
      announcementId,
      userId,
      announcementInput,
      client
    );

    if (!announcement) {
      throw createError(409, 'Office announcement could not be updated');
    }

    await notifyOrganizationUsers(
      client,
      organizationId,
      announcement,
      'updated'
    );

    return announcement;
  });
}

export async function cancelOfficeAnnouncement(
  organizationId,
  userId,
  id
) {
  const announcementId = validateAnnouncementId(id);

  return withTransaction(async (client) => {
    const existing = await getOfficeAnnouncementById(
      organizationId,
      announcementId,
      client
    );

    if (!existing) {
      throw createError(404, 'Office announcement not found');
    }

    if (existing.status === 'cancelled') {
      throw createError(400, 'Office announcement is already cancelled');
    }

    const announcement = await queryCancelOfficeAnnouncement(
      organizationId,
      announcementId,
      userId,
      client
    );

    if (!announcement) {
      throw createError(409, 'Office announcement could not be cancelled');
    }

    await notifyOrganizationUsers(
      client,
      organizationId,
      announcement,
      'cancelled'
    );

    return announcement;
  });
}
