const ALGERIAN_LOCAL_PHONE = /^0\d{9}$/;
const ALGERIAN_E164_PHONE = /^\+213\d{9}$/;

function compactPhoneNumber(value: string) {
  return value.trim().replace(/[\s().-]/g, "");
}

export function normalizeAlgerianPhone(value: string) {
  const compact = compactPhoneNumber(value);

  if (ALGERIAN_E164_PHONE.test(compact)) {
    return compact;
  }

  if (ALGERIAN_LOCAL_PHONE.test(compact)) {
    return `+213${compact.slice(1)}`;
  }

  if (/^213\d{9}$/.test(compact)) {
    return `+${compact}`;
  }

  throw new Error("Enter a valid phone number such as 0555555555.");
}

export function normalizeParentIdentifier(value: string) {
  const identifier = value.trim();
  return identifier.includes("@")
    ? identifier.toLowerCase()
    : normalizeAlgerianPhone(identifier);
}

export function toLocalAlgerianPhone(value: string | null | undefined) {
  const compact = compactPhoneNumber(value ?? "");
  return ALGERIAN_E164_PHONE.test(compact)
    ? `0${compact.slice(4)}`
    : value ?? "";
}
