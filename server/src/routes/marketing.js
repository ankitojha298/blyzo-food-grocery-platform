import { Router } from 'express';
import {
  getSponsors,
  createSponsor,
  updateSponsor,
  deleteSponsor,
  getBanners,
  getAdminBanners,
  createBanner,
  updateBanner,
  deleteBanner,
  patchBannerStatus,
  recordImpression,
  recordClick,
  getAdminBannerAnalytics
} from '../controllers/marketing.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';

const router = Router();

// Public banner & sponsor listing
router.get('/sponsors', getSponsors);
router.get('/banners', getBanners);

// Public tracking actions (bypass authentication so guest / customer views register events)
router.post('/admin/banners/:id/impression', recordImpression);
router.post('/admin/banners/:id/click', recordClick);

// Admin Protected endpoints
router.get('/admin/banners', authenticate, authorizeRoles('ADMIN'), getAdminBanners);
router.post('/admin/banners', authenticate, authorizeRoles('ADMIN'), createBanner);
router.put('/admin/banners/:id', authenticate, authorizeRoles('ADMIN'), updateBanner);
router.delete('/admin/banners/:id', authenticate, authorizeRoles('ADMIN'), deleteBanner);
router.patch('/admin/banners/:id/status', authenticate, authorizeRoles('ADMIN'), patchBannerStatus);
router.get('/admin/banners/analytics', authenticate, authorizeRoles('ADMIN'), getAdminBannerAnalytics);

router.post('/admin/sponsors', authenticate, authorizeRoles('ADMIN'), createSponsor);
router.put('/admin/sponsors/:id', authenticate, authorizeRoles('ADMIN'), updateSponsor);
router.delete('/admin/sponsors/:id', authenticate, authorizeRoles('ADMIN'), deleteSponsor);

export default router;
