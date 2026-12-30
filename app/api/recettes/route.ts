import { db } from "@/lib/db";
import { recipes } from "@/lib/schema";
import { NextResponse, type NextRequest } from "next/server";
import { asc, eq } from "drizzle-orm";
import type { Recipe } from "@/types/recipe";
import type { ImageStatus } from "@/types/recipe";
import { getDeviceId, invalidSession } from "@/lib/device";

export async function GET(request: NextRequest) {
  const deviceId = getDeviceId(request);
  if (!deviceId) return invalidSession();

  try {
    // On ne sélectionne PAS la colonne image (~2,6 Mo par recette) : cette route est appelée
    // toutes les 3 s pendant le chargement des images, elle doit rester légère.
    const rows = await db
      .select({
        id: recipes.id,
        title: recipes.title,
        description: recipes.description,
        prepTime: recipes.prepTime,
        ingredients: recipes.ingredients,
        steps: recipes.steps,
        imageStatus: recipes.imageStatus,
      })
      .from(recipes)
      .where(eq(recipes.deviceId, deviceId))
      // Sans ORDER BY, PostgreSQL ne garantit aucun ordre : on trie des plus anciennes aux plus récentes.
      .orderBy(asc(recipes.createdAt))
      .limit(100);

    const result: Recipe[] = rows.map((row) => {
      const imageStatus = (row.imageStatus ?? "idle") as ImageStatus;
      return {
        id: row.id,
        title: row.title,
        description: row.description,
        // L'image est servie à part, et seulement une fois prête.
        image: imageStatus === "ready" ? `/api/recettes/${row.id}/image` : "",
        imageStatus,
        prepTime: row.prepTime,
        ingredients: JSON.parse(row.ingredients) as string[],
        steps: JSON.parse(row.steps) as string[],
      };
    });
    return NextResponse.json(result);
  } catch (err) {
    console.error("Erreur GET /api/recettes :", err);
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
