import {
  getOfficeAnnouncements as serviceGetOfficeAnnouncements,
  getOfficeAnnouncement as serviceGetOfficeAnnouncement,
  createOfficeAnnouncement as serviceCreateOfficeAnnouncement,
  updateOfficeAnnouncement as serviceUpdateOfficeAnnouncement,
  cancelOfficeAnnouncement as serviceCancelOfficeAnnouncement
} from './office-announcements.service.js';

function handleError(res, error) {
  console.error('Office Announcements API Error:', {
    status: error.status || 500,
    message: error.message
  });

  return res.status(error.status || 500).json({
    message: error.status ? error.message : 'Internal server error'
  });
}

export async function getOfficeAnnouncements(req, res) {
  try {
    const announcements = await serviceGetOfficeAnnouncements(
      req.user.organizationId,
      req.query.status
    );

    return res.status(200).json({
      announcements
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function getOfficeAnnouncement(req, res) {
  try {
    const announcement = await serviceGetOfficeAnnouncement(
      req.user.organizationId,
      req.params.id
    );

    return res.status(200).json({
      announcement
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function createOfficeAnnouncement(req, res) {
  try {
    const announcement = await serviceCreateOfficeAnnouncement(
      req.user.organizationId,
      req.user.userId,
      req.body
    );

    return res.status(201).json({
      message: 'Office announcement created successfully',
      announcement
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function updateOfficeAnnouncement(req, res) {
  try {
    const announcement = await serviceUpdateOfficeAnnouncement(
      req.user.organizationId,
      req.user.userId,
      req.params.id,
      req.body
    );

    return res.status(200).json({
      message: 'Office announcement updated successfully',
      announcement
    });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function cancelOfficeAnnouncement(req, res) {
  try {
    const announcement = await serviceCancelOfficeAnnouncement(
      req.user.organizationId,
      req.user.userId,
      req.params.id
    );

    return res.status(200).json({
      message: 'Office announcement cancelled successfully',
      announcement
    });
  } catch (error) {
    return handleError(res, error);
  }
}
