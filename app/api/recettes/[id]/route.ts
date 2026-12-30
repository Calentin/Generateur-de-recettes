import { db } from "@/lib/db";
import { recipes } from "@/lib/schema";
import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getDeviceId, invalidSession, isValidId } from "@/lib/device";

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const deviceId = getDeviceId(request);
    if (!deviceId) return invalidSession();
    const { id } = await params;
    if (!isValidId(id)) return NextResponse.json({ error: "Id invalide" }, { status: 400 });

    // "id ET device_id" : impossible de supprimer la recette d'un autre visiteur.
    const deleted = await db
        .delete(recipes)
        .where(and(eq(recipes.id, id), eq(recipes.deviceId, deviceId)))
        .returning({ id: recipes.id });
    if (deleted.length === 0) return NextResponse.json({ error: "Introuvable" }, { status: 404 });
    return NextResponse.json({ message: "Recipe deleted" });
}
