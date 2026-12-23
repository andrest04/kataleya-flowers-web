export const IS_ENABLED_ADMIN = "u.role = 'admin' AND u.banned IS FALSE";

export const HAS_PASSWORD =
  "EXISTS (SELECT 1 FROM auth_accounts a WHERE a.user_id = u.id AND a.provider_id = 'credential' AND a.password IS NOT NULL)";
