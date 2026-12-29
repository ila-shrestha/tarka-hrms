import {
  getProductiveTimeSettings,
  updateProductiveTimeSettings,
} from './organizations-settings.service.js';

function handleError(res, error) {
  console.error('Organization settings error:', error);

  return res.status(error.status || 500).json({
    message: error.status ? error.message : 'Internal server error',
  });
}

export async function getProductiveTimeSettingsController(req, res) {
  try {
    const settings = await getProductiveTimeSettings(req.user.organizationId);

    return res.status(200).json({ settings });
  } catch (error) {
    return handleError(res, error);
  }
}

export async function updateProductiveTimeSettingsController(req, res) {
  try {
    const settings = await updateProductiveTimeSettings(req.user.organizationId, req.body);

    return res.status(200).json({
      message: 'Productive-time settings updated successfully',
      settings,
    });
  } catch (error) {
    return handleError(res, error);
  }
}
