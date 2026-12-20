import { getDashboardStats } from "../services/resourceService.js";
import { serializeResource } from "../utils/serializeResource.js";

export async function getStats(req, res, next) {
  try {
    const { stats, recentResources } = await getDashboardStats(req.userId);
    return res.status(200).json({
      success: true,
      stats,
      recentResources: recentResources.map(serializeResource),
    });
  } catch (error) {
    return next(error);
  }
}
