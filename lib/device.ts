import type { NextRequest } from "next/server";

export const DEVICE_COOKIE = "papilo_device";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function isValidDeviceId(value: string | undefined): value is string {
  return !!value && UUID_RE.test(value);
}

// Les ids des lignes (recettes, ingrédients) sont aussi des UUID v4 générés par PostgreSQL.
export const isValidId = isValidDeviceId;

// Identifiant du visiteur, lu dans son cookie. null si absent ou mal formé.
export function getDeviceId(request: NextRequest): string | null {
  const value = request.cookies.get(DEVICE_COOKIE)?.value;
  return isValidDeviceId(value) ? value : null;
}

export function invalidSession(): Response {
  return new Response("Session invalide. Rechargez la page puis réessayez.", { status: 403 });
}
