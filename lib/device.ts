export const DEVICE_COOKIE = "papilo_device";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function isValidDeviceId(value: string | undefined): value is string {
  return !!value && UUID_RE.test(value);
}
