function getAdminToken() {
  return process.env.ADMIN_REVIEW_TOKEN || process.env.TELEMETRY_ADMIN_TOKEN || "";
}

export function hasAdminAccessConfigured() {
  return Boolean(getAdminToken().trim());
}

export function isAdminAuthorized(req: Request) {
  const requiredToken = getAdminToken();
  if (!requiredToken) {
    return true;
  }

  const authHeader = req.headers.get("authorization") || "";
  if (authHeader === `Bearer ${requiredToken}`) {
    return true;
  }

  const headerToken = req.headers.get("x-admin-token") || "";
  if (headerToken === requiredToken) {
    return true;
  }

  const url = new URL(req.url);
  const queryToken = url.searchParams.get("token") || "";
  return queryToken === requiredToken;
}
