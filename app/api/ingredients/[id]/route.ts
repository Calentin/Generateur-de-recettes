import { db } from "@/lib/db";
import { ingredients } from "@/lib/schema";
import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getDeviceId, invalidSession, isValidId } from "@/lib/device";
import { ingredientInputSchema } from "@/lib/ingredientSchema";

type Params = { params: Promise<{ id: string }> };

// La condition "id ET device_id" garantit qu'on ne touche qu'à SES propres ingrédients :
// avec l'id d'un autre visiteur, la requête ne trouve simplement aucune ligne.
const ownedBy = (id: string, deviceId: string) =>
    and(eq(ingredients.id, id), eq(ingredients.deviceId, deviceId));

export async function DELETE(request: NextRequest, { params }: Params) {
    const deviceId = getDeviceId(request);
    if (!deviceId) return invalidSession();
    const { id } = await params;
    if (!isValidId(id)) return NextResponse.json({ error: "Id invalide" }, { status: 400 });

    const deleted = await db.delete(ingredients).where(ownedBy(id, deviceId)).returning({ id: ingredients.id });
    if (deleted.length === 0) return NextResponse.json({ error: "Introuvable" }, { status: 404 });
    return NextResponse.json({ message: "Ingrédient supprimé" });
}

export async function PUT(request: NextRequest, { params }: Params) {
    const deviceId = getDeviceId(request);
    if (!deviceId) return invalidSession();
    const { id } = await params;
    if (!isValidId(id)) return NextResponse.json({ error: "Id invalide" }, { status: 400 });

    const parsed = ingredientInputSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Ingrédient invalide" }, { status: 400 });
    }

    const updated = await db
        .update(ingredients)
        .set(parsed.data)
        .where(ownedBy(id, deviceId))
        .returning({ id: ingredients.id, name: ingredients.name, quantity: ingredients.quantity, createdAt: ingredients.createdAt });
    if (updated.length === 0) return NextResponse.json({ error: "Introuvable" }, { status: 404 });
    return NextResponse.json(updated[0]);
}
