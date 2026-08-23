import { Sponsor, Banner } from '../models/index.js';
import { redisClient } from '../config/redis.js';

// ==========================================
// 1. Sponsor Management Controllers
// ==========================================

export const getSponsors = async (req, res) => {
  try {
    const sponsors = await Sponsor.find({}).sort({ name: 1 });
    res.status(200).json({ success: true, sponsors });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createSponsor = async (req, res) => {
  try {
    const { name, logo, website, description, status } = req.body;
    if (!name || !logo) {
      return res.status(400).json({ success: false, message: 'Name and Logo are required' });
    }
    const sponsor = await Sponsor.create({ name, logo, website, description, status });
    res.status(201).json({ success: true, sponsor });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const updateSponsor = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, logo, website, description, status } = req.body;
    const sponsor = await Sponsor.findByIdAndUpdate(id, { name, logo, website, description, status }, { new: true });
    if (!sponsor) {
      return res.status(404).json({ success: false, message: 'Sponsor not found' });
    }
    res.status(200).json({ success: true, sponsor });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteSponsor = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if sponsor is used by any active or scheduled campaigns
    const bannerUsage = await Banner.findOne({
      sponsorId: id,
      isActive: true,
      endDate: { $gte: new Date() }
    });
    
    if (bannerUsage) {
      return res.status(400).json({
        success: false,
        message: 'This sponsor is currently used by active campaigns.'
      });
    }
    
    const deleted = await Sponsor.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Sponsor not found' });
    }
    res.status(200).json({ success: true, message: 'Sponsor deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ==========================================
// 2. Banner Management Controllers
// ==========================================

const updateBannerStatuses = (banners) => {
  const now = new Date();
  return banners.map(banner => {
    let currentStatus = banner.status;
    if (!banner.isActive || banner.status === 'PAUSED') {
      currentStatus = 'PAUSED';
    } else if (now < new Date(banner.startDate)) {
      currentStatus = 'SCHEDULED';
    } else if (now > new Date(banner.endDate)) {
      currentStatus = 'EXPIRED';
    } else {
      currentStatus = 'ACTIVE';
    }
    return { ...banner, status: currentStatus };
  });
};

export const getBanners = async (req, res) => {
  try {
    const { placement } = req.query;
    if (!placement) {
      return res.status(400).json({ success: false, message: 'Placement is required' });
    }

    const cacheKey = `blyzo:banners:${placement}`;
    if (redisClient) {
      try {
        const cached = await redisClient.get(cacheKey);
        if (cached) {
          return res.status(200).json({ success: true, banners: JSON.parse(cached) });
        }
      } catch (e) {
        console.warn('Redis read failed:', e.message);
      }
    }

    const now = new Date();
    const banners = await Banner.find({
      placement,
      isActive: true,
      startDate: { $lte: now },
      endDate: { $gte: now }
    })
    .populate('sponsorId')
    .sort({ priority: -1, createdAt: -1 });

    if (redisClient) {
      try {
        await redisClient.setEx(cacheKey, 300, JSON.stringify(banners));
      } catch (e) {
        console.warn('Redis write failed:', e.message);
      }
    }

    res.status(200).json({ success: true, banners });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getAdminBanners = async (req, res) => {
  try {
    let banners = await Banner.find({}).populate('sponsorId').sort({ createdAt: -1 }).lean();
    banners = updateBannerStatuses(banners);
    res.status(200).json({ success: true, banners });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createBanner = async (req, res) => {
  try {
    const { title, description, sponsorId, desktopImage, mobileImage, ctaText, ctaUrl, placement, priority, startDate, endDate, isActive, status } = req.body;
    
    const banner = await Banner.create({
      title, description, sponsorId, desktopImage, mobileImage, ctaText, ctaUrl, placement,
      priority: Number(priority || 0),
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      isActive: isActive !== false,
      status: status || 'DRAFT',
      createdBy: req.user.id
    });

    if (redisClient) {
      await redisClient.del(`blyzo:banners:${placement}`);
    }

    res.status(201).json({ success: true, banner });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const updateBanner = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, sponsorId, desktopImage, mobileImage, ctaText, ctaUrl, placement, priority, startDate, endDate, isActive, status } = req.body;
    
    const oldBanner = await Banner.findById(id);
    if (!oldBanner) {
      return res.status(404).json({ success: false, message: 'Banner not found' });
    }

    const banner = await Banner.findByIdAndUpdate(id, {
      title, description, sponsorId, desktopImage, mobileImage, ctaText, ctaUrl, placement,
      priority: Number(priority || 0),
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      isActive: isActive !== false,
      status: status || 'DRAFT'
    }, { new: true });

    if (redisClient) {
      await redisClient.del(`blyzo:banners:${oldBanner.placement}`);
      if (oldBanner.placement !== placement) {
        await redisClient.del(`blyzo:banners:${placement}`);
      }
    }

    res.status(200).json({ success: true, banner });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteBanner = async (req, res) => {
  try {
    const { id } = req.params;
    const banner = await Banner.findByIdAndDelete(id);
    if (!banner) {
      return res.status(404).json({ success: false, message: 'Banner not found' });
    }

    if (redisClient) {
      await redisClient.del(`blyzo:banners:${banner.placement}`);
    }

    res.status(200).json({ success: true, message: 'Banner deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const patchBannerStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive, status } = req.body;
    
    const updateData = {};
    if (isActive !== undefined) updateData.isActive = isActive;
    if (status !== undefined) updateData.status = status;

    const banner = await Banner.findByIdAndUpdate(id, updateData, { new: true });
    if (!banner) {
      return res.status(404).json({ success: false, message: 'Banner not found' });
    }

    if (redisClient) {
      await redisClient.del(`blyzo:banners:${banner.placement}`);
    }

    res.status(200).json({ success: true, banner });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const recordImpression = async (req, res) => {
  try {
    const { id } = req.params;
    await Banner.findByIdAndUpdate(id, { $inc: { impressions: 1 } });
    res.status(200).json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const recordClick = async (req, res) => {
  try {
    const { id } = req.params;
    const { placement } = req.body;
    const userId = req.user ? req.user.id : null;
    await Banner.findByIdAndUpdate(id, { $inc: { clicks: 1 } });
    console.log(`🎯 Registered campaign click: BannerId=${id}, Placement=${placement}, User=${userId}`);
    res.status(200).json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getAdminBannerAnalytics = async (req, res) => {
  try {
    const banners = await Banner.find({}).populate('sponsorId').lean();
    const stats = banners.map(b => {
      const ctr = b.impressions > 0 ? (b.clicks / b.impressions) * 100 : 0;
      return {
        _id: b._id,
        title: b.title,
        placement: b.placement,
        impressions: b.impressions,
        clicks: b.clicks,
        ctr: parseFloat(ctr.toFixed(2)),
        sponsor: b.sponsorId ? b.sponsorId.name : 'Unknown'
      };
    });
    res.status(200).json({ success: true, analytics: stats });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
