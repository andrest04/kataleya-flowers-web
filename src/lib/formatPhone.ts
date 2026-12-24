const PERUVIAN_MOBILE = /^51(\d{3})(\d{3})(\d{3})$/;

export function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  const groups = PERUVIAN_MOBILE.exec(digits);
  return groups ? `+51 ${groups.slice(1).join(' ')}` : `+${digits}`;
}
