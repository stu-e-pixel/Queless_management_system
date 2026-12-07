const sanitizeOwner = (owner) => {
  if (!owner) return null;

  const data = owner.toObject ? owner.toObject() : { ...owner };

  delete data.password;
  delete data.refreshToken;
  delete data.identityNumber;

  return data;
};

module.exports=sanitizeOwner