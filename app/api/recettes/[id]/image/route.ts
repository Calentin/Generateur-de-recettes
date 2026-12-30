import { db } from "@/lib/db";
import { recipes } from "@/lib/schema";
import { and, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDeviceId, invalidSession, isValidId } from "@/lib/device";

// Sert l'image d'UNE recette, en binaire (et non plus en base64 dans la liste).
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const deviceId = getDeviceId(request);
  if (!deviceId) return invalidSession();
  const { id } = await params;
  if (!isValidId(id)) return new Response("Id invalide", { status: 400 });

  const [row] = await db
    .select({ image: recipes.image })
    .from(recipes)
    .where(and(eq(recipes.id, id), eq(recipes.deviceId, deviceId), eq(recipes.imageStatus, "ready")));

  const match = row?.image?.match(/^data:(image\/(?:png|jpeg|webp));base64,(.+)$/);
  if (!match) return new Response("Image introuvable", { status: 404 });

  return new Response(Buffer.from(match[2], "base64"), {
    headers: {
      "Content-Type": match[1],
      // Une image générée ne change jamais : le navigateur la garde en cache un an
      // et ne la redemande plus. "private" : réservée à ce visiteur, pas de cache partagé.
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
