import { db } from "@/lib/db";
import { ingredients } from "@/lib/schema";
import { asc, eq, sql } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getDeviceId, invalidSession } from "@/lib/device";
import { ingredientInputSchema, MAX_INGREDIENTS_PER_DEVICE } from "@/lib/ingredientSchema";
import { rejectBots } from "@/lib/botProtection";

export async function GET(request: NextRequest) {
    const deviceId = getDeviceId(request);
    if (!deviceId) return invalidSession();

    // Seulement les ingrédients de ce visiteur.
    const result = await db
        .select({ id: ingredients.id, name: ingredients.name, quantity: ingredients.quantity, createdAt: ingredients.createdAt })
        .from(ingredients)
        .where(eq(ingredients.deviceId, deviceId))
        .orderBy(asc(ingredients.createdAt))
        .limit(MAX_INGREDIENTS_PER_DEVICE);
    return NextResponse.json(result);
}

export async function POST(request: NextRequest) {
    const botRejection = await rejectBots();
    if (botRejection) return botRejection;

    const deviceId = getDeviceId(request);
    if (!deviceId) return invalidSession();

    // Validation Zod : on ne fait jamais confiance au corps envoyé par le client.
    const parsed = ingredientInputSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Ingrédient invalide" }, { status: 400 });
    }

    const [{ count }] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(ingredients)
        .where(eq(ingredients.deviceId, deviceId));
    if (count >= MAX_INGREDIENTS_PER_DEVICE) {
        return NextResponse.json({ error: `${MAX_INGREDIENTS_PER_DEVICE} ingrédients maximum` }, { status: 400 });
    }

    const [created] = await db
        .insert(ingredients)
        .values({ ...parsed.data, deviceId })
        .returning({ id: ingredients.id, name: ingredients.name, quantity: ingredients.quantity, createdAt: ingredients.createdAt });
    return NextResponse.json(created);
}
