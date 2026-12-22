import { many, one } from '../../utils/query.js';

// List announcements belonging to one organization.
// By default, includes both active and cancelled announcements.
export async function getOfficeAnnouncements(
  organizationId,
  status = null
) {
  return many(
    `SELECT
       id,
       organization_id,
       title,
       description,
       announcement_type,
       start_date,
       end_date,
       status,
       created_by,
       updated_by,
       cancelled_by,
       created_at,
       updated_at,
       cancelled_at
     FROM office_announcements
     WHERE organization_id = $1
       AND ($2::VARCHAR IS NULL OR status = $2)
     ORDER BY start_date DESC, id DESC`,
    [organizationId, status]
  );
}

// Get one announcement within the requesting organization.
export async function getOfficeAnnouncementById(
  organizationId,
  announcementId,
  db
) {
  return one(
    `SELECT
       id,
       organization_id,
       title,
       description,
       announcement_type,
       start_date,
       end_date,
       status,
       created_by,
       updated_by,
       cancelled_by,
       created_at,
       updated_at,
       cancelled_at
     FROM office_announcements
     WHERE organization_id = $1
       AND id = $2`,
    [organizationId, announcementId],
    db
  );
}

// Create an office-wide announcement.
export async function createOfficeAnnouncement(
  organizationId,
  userId,
  {
    title,
    description,
    announcementType,
    startDate,
    endDate
  },
  db
) {
  return one(
    `INSERT INTO office_announcements (
       organization_id,
       title,
       description,
       announcement_type,
       start_date,
       end_date,
       created_by
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      organizationId,
      title,
      description,
      announcementType,
      startDate,
      endDate,
      userId
    ],
    db
  );
}

// Update an active announcement.
// Cancelled announcements cannot be edited.
export async function updateOfficeAnnouncement(
  organizationId,
  announcementId,
  userId,
  {
    title,
    description,
    announcementType,
    startDate,
    endDate
  },
  db
) {
  return one(
    `UPDATE office_announcements
     SET title = $3,
         description = $4,
         announcement_type = $5,
         start_date = $6,
         end_date = $7,
         updated_by = $8,
         updated_at = NOW()
     WHERE organization_id = $1
       AND id = $2
       AND status = 'active'
     RETURNING *`,
    [
      organizationId,
      announcementId,
      title,
      description,
      announcementType,
      startDate,
      endDate,
      userId
    ],
    db
  );
}

// Soft-cancel an announcement while preserving its audit details.
export async function cancelOfficeAnnouncement(
  organizationId,
  announcementId,
  userId,
  db
) {
  return one(
    `UPDATE office_announcements
     SET status = 'cancelled',
         cancelled_by = $3,
         cancelled_at = NOW(),
         updated_by = $3,
         updated_at = NOW()
     WHERE organization_id = $1
       AND id = $2
       AND status = 'active'
     RETURNING *`,
    [organizationId, announcementId, userId],
    db
  );
}

// Find all active login accounts in an organization.
// These accounts will receive announcement notifications.
export async function getActiveOrganizationUsers(
  organizationId,
  db
) {
  return many(
    `SELECT id
     FROM users
     WHERE organization_id = $1
       AND is_active = TRUE
     ORDER BY id`,
    [organizationId],
    db
  );
}
