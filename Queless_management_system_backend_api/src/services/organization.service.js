const Organization = require("../model/OrganizationModel");
const {
  getOrganizationCache,
  setOrganizationCache,
  deleteOrganizationCache,
  getOrganizationsCacheVersion,
  getOrganizationsCache,
  setOrganizationsCache,
  invalidateOrganizationsCache,
} = require("../redis/OrganizationCache");
const logger = require("../utils/logger");


const generateSlug = (name) => {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
};


const createUniqueSlug = async (name) => {
  const baseSlug = generateSlug(name);
  let slug = baseSlug;
  let count = 1;

  while (await Organization.exists({ slug })) {
    slug = `${baseSlug}-${count}`;
    count++;
  }

  return slug;
};


const createOrganizationService = async (data, userId) => {
  const organizationData = { ...data };

 
  if (typeof organizationData.address === "string") {
    try {
      organizationData.address = JSON.parse(organizationData.address);
    } catch {
      const error = new Error("Invalid address format");
      error.statusCode = 400;
      throw error;
    }
  }

  const slug = await createUniqueSlug(organizationData.name);

  const organization = await Organization.create({
    ...organizationData,
    slug,
    createdBy: userId,
    status: "PENDING",
  });

  const newCacheVersion = await invalidateOrganizationsCache();

  console.log("ORGANIZATION CACHE VERSION UPDATED:", newCacheVersion);

  return organization;
};



const getMyOrganizationsService = async (userId, filters) => {
  const { page, limit, status } = filters;

  try {
    const skip = (page - 1) * limit;

    const query = {
      createdBy: userId,
      isDeleted: false,
    };

    if (status) {
      query.status = status;
    }
   

    const cacheVersion = await getOrganizationsCacheVersion();

    const cacheKey = `Organizations:list:v${cacheVersion}:${JSON.stringify({
      userId: userId.toString(),
      status,
      page,
      limit,
    })}`;

    console.log("CURRENT USER CACHE VERSION:", cacheVersion);
    console.log("USER CACHE KEY:", cacheKey);

    const cachedData = await getOrganizationsCache(cacheKey);

    if (cachedData) {
      logger.info("My organizations fetched from Redis cache", {
        userId,
        cacheKey,
      });

      return {
        source: "redis",
        ...cachedData,
      };
    }

    logger.info("My organizations cache miss. Fetching from MongoDB", {
      userId,
      cacheKey,
    });

    // MongoDB aggregation
    const pipeline = [
      {
        $match: query,
      },
      {
        $sort: {
          createdAt: -1,
        },
      },
      {
        $facet: {
          data: [
            {
              $skip: skip,
            },
            {
              $limit: limit,
            },
            {
              $lookup: {
                from: "users",
                localField: "createdBy",
                foreignField: "_id",
                as: "createdBy",
                pipeline: [
                  {
                    $project: {
                      firstName: 1,
                      lastName: 1,
                      email: 1,
                    },
                  },
                ],
              },
            },
            {
              $unwind: {
                path: "$createdBy",
                preserveNullAndEmptyArrays: true,
              },
            },
          ],
          total: [
            {
              $count: "totalOrganizations",
            },
          ],
        },
      },
    ];

    const result = await Organization.aggregate(pipeline);

    const organizationData = result[0]?.data || [];

    const totalOrganizations = result[0]?.total[0]?.totalOrganizations || 0;

    const responseData = {
      count: organizationData.length,
      total: totalOrganizations,
      currentPage: page,
      totalPages: Math.ceil(totalOrganizations / limit),
      data: organizationData,
    };

    // Store response in Redis (TTL: 300 seconds)
    await setOrganizationsCache(cacheKey, responseData, 300);

    logger.info("My organizations fetched successfully from MongoDB", {
      userId,
      totalOrganizations,
      currentPage: page,
      count: organizationData.length,
    });

    return {
      source: "mongodb",
      ...responseData,
    };
  } catch (error) {
    logger.error("Get my organizations service failed", {
      userId,
      message: error.message,
      stack: error.stack,
    });

    throw error;
  }
};



const getAllOrganizationsService = async (filters) => {
  const { page, limit, status, organizationType, search } = filters;

  try {
    const skip = (page - 1) * limit;

    const query = {
      isDeleted: false,
    };

    if (status) {
      query.status = status;
    }

    if (organizationType) {
      query.organizationType = organizationType;
    }

    if (search) {
      const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

      query.name = {
        $regex: escapedSearch,
        $options: "i",
      };
    }
   

    const cacheVersion = await getOrganizationsCacheVersion();

    const cacheKey = `Organizations:list:v${cacheVersion}:${JSON.stringify({
      status,
      organizationType,
      search,
      page,
      limit,
    })}`;

    console.log("CURRENT USER CACHE VERSION:", cacheVersion);
    console.log("USER CACHE KEY:", cacheKey);

    const cachedData = await getOrganizationsCache(cacheKey);

    if (cachedData) {
      logger.info("Organizations fetched from Redis cache", {
        cacheKey,
      });

      return {
        source: "redis",
        ...cachedData,
      };
    }

    logger.info("Organization cache miss. Fetching from MongoDB", {
      cacheKey,
    });

    // MongoDB aggregation
    const pipeline = [
      {
        $match: query,
      },
      {
        $sort: {
          createdAt: -1,
        },
      },
      {
        $facet: {
          data: [
            {
              $skip: skip,
            },
            {
              $limit: limit,
            },
            {
              $lookup: {
                from: "users",
                localField: "createdBy",
                foreignField: "_id",
                as: "createdBy",
                pipeline: [
                  {
                    $project: {
                      firstName: 1,
                      lastName: 1,
                      email: 1,
                    },
                  },
                ],
              },
            },
            {
              $unwind: {
                path: "$createdBy",
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $lookup: {
                from: "users",
                localField: "approvedBy",
                foreignField: "_id",
                as: "approvedBy",
                pipeline: [
                  {
                    $project: {
                      firstName: 1,
                      lastName: 1,
                      email: 1,
                    },
                  },
                ],
              },
            },
            {
              $unwind: {
                path: "$approvedBy",
                preserveNullAndEmptyArrays: true,
              },
            },
          ],
          total: [
            {
              $count: "totalOrganizations",
            },
          ],
        },
      },
    ];

    const result = await Organization.aggregate(pipeline);

    const organizationData = result[0]?.data || [];

    const totalOrganizations = result[0]?.total[0]?.totalOrganizations || 0;

    const responseData = {
      count: organizationData.length,
      total: totalOrganizations,
      currentPage: page,
      totalPages: Math.ceil(totalOrganizations / limit),
      data: organizationData,
    };

    // Store response in Redis (TTL: 300 seconds)
    await setOrganizationsCache(cacheKey, responseData, 300);

    logger.info("Organizations fetched successfully from MongoDB", {
      totalOrganizations,
      currentPage: page,
      count: organizationData.length,
    });

    return {
      source: "mongodb",
      ...responseData,
    };
  } catch (error) {
    logger.error("Get all organizations service failed", {
      message: error.message,
      stack: error.stack,
    });

    throw error;
  }
};

const getOrganizationByIdService = async (organizationId, userId, isAdmin) => {
  const query = {
    _id: organizationId,
    isDeleted: false,
  };

  if (!isAdmin) {
    query.createdBy = userId;
  }

  return await Organization.findOne(query)
    .populate("createdBy", "firstName lastName email")
    .populate("approvedBy", "firstName lastName email");
};



const updateOrganizationService = async (organizationId, userId, data) => {
  const organization = await Organization.findOne({
    _id: organizationId,
    createdBy: userId,
    isDeleted: false,
  });

  if (!organization) {
    return null;
  }


  if (
    organization.status === "APPROVED" ||
    organization.status === "SUSPENDED"
  ) {
    const error = new Error(
      "Approved or suspended organization cannot be updated"
    );
    error.statusCode = 403;
    throw error;
  }

 
  if (typeof data.address === "string") {
    try {
      data.address = JSON.parse(data.address);
    } catch (error) {
      const validationError = new Error("Invalid address format");
      validationError.statusCode = 400;
      throw validationError;
    }
  }


  Object.assign(organization, data);


  if (data.name) {
    organization.slug = await createUniqueSlug(data.name);
  }


  organization.status = "PENDING";
  organization.approvedBy = null;
  organization.approvedAt = null;

  await organization.save();

  const newCacheVersion = await invalidateOrganizationsCache();

  console.log("ORGANIZATION CACHE VERSION UPDATED:", newCacheVersion);

  return organization;
};



const deleteOrganizationService = async (organizationId, userId) => {
  return await Organization.findOneAndUpdate(
    {
      _id: organizationId,
      createdBy: userId,
      isDeleted: false,
    },
    {
      $set: {
        isDeleted: true,
      },
    },
    {
      new: true,
    },
  );
};

const retriveDeletedOrganizationService = async (organizationId) => {
  try {
    const organization = await Organization.findOne({
      _id: organizationId,
      isDeleted: true,
    });

    if (!organization) {
      return null;
    }

    // Restore organization
    organization.isDeleted = false;

    // Admin approval required again
    organization.status = "PENDING";
    organization.approvedBy = null;
    organization.approvedAt = null;

    await organization.save();

    // Clear Redis cache
    const newCacheVersion = await invalidateOrganizationsCache();

      console.log("USER CACHE VERSION UPDATED:", newCacheVersion);

    return organization;
  } catch (error) {
    logger.error("Restore deleted organization service failed", {
      organizationId,
      message: error.message,
      stack: error.stack,
    });

    throw error;
  }
};

const forceDeleteOrganizationService = async (organizationId) => {
  try {
    const organization = await Organization.findOne({
      _id: organizationId,
      isDeleted: true,
    });

    if (!organization) {
      return null;
    }

    await Organization.deleteOne({
      _id: organizationId,
      isDeleted: true,
    });

    if (organization.public_id) {
      try {
        await cloudinary.uploader.destroy(organization.public_id);

        logger.info("Organization logo deleted from Cloudinary", {
          organizationId,
          public_id: organization.public_id,
        });
      } catch (cloudinaryError) {
        logger.error("Organization Cloudinary image deletion failed", {
          organizationId,
          public_id: organization.public_id,
          message: cloudinaryError.message,
        });
      }
    }

    const newCacheVersion = await invalidateOrganizationsCache();

      console.log("USER CACHE VERSION UPDATED:", newCacheVersion);

    return organization;
  } catch (error) {
    logger.error("Force delete organization service failed", {
      organizationId,
      message: error.message,
      stack: error.stack,
    });

    throw error;
  }
};


const updateOrganizationStatusService = async (
  organizationId,
  adminId,
  status,
) => {
  const updateData = {
    status,
  };

  if (status === "APPROVED") {
    updateData.approvedBy = adminId;
    updateData.approvedAt = new Date();
  } else {
    updateData.approvedBy = null;
    updateData.approvedAt = null;
  }

  return await Organization.findOneAndUpdate(
    {
      _id: organizationId,
      isDeleted: false,
    },
    {
      $set: updateData,
    },
    {
      new: true,
      runValidators: true,
    },
  )
    .populate("createdBy", "firstName lastName email")
    .populate("approvedBy", "firstName lastName email");
};

module.exports = {
  createOrganizationService,
  getMyOrganizationsService,
  getAllOrganizationsService,
  getOrganizationByIdService,
  updateOrganizationService,
  deleteOrganizationService,
  updateOrganizationStatusService,
  retriveDeletedOrganizationService,
  forceDeleteOrganizationService,
};
