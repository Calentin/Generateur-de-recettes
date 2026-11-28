import { streamText } from "ai";
import { openai } from "@ai-sdk/openai";
import OpenAI from "openai";
import type { NextRequest } from "next/server";
import { chatRequests, ingredients, recipes } from "@/lib/schema";
import { db } from "@/lib/db";
import { eq, sql } from "drizzle-orm";
import type { Recipe } from "@/types/recipe";
import { DEVICE_COOKIE, isValidDeviceId } from "@/lib/device";

const IP_LIMIT_PER_DAY = 3;
const DEVICE_LIMIT_PER_DAY = 3;
const GLOBAL_LIMIT_PER_DAY = 30;
const COOLDOWN_SECONDS = 60;
const RATE_LIMIT_LOCK_KEY = 834_271;

function ipv6Prefix(ip: string): string {
  const [head, tail = ""] = ip.split("::");
  const h = head ? head.split(":") : [];
  const t = tail ? tail.split(":") : [];
  const groups = ip.includes("::")
    ? [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill("0"), ...t]
    : h;
  return groups
    .slice(0, 4)
    .map((g) => (parseInt(g, 16) || 0).toString(16))
    .join(":") + "::/64";
}

function getClientIp(request: NextRequest): string {
  const raw =
    request.headers.get("x-real-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0];
  const ip = raw?.trim().toLowerCase();
  if (!ip) return "unknown";
  const mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return mapped[1];
  return ip.includes(":") ? ipv6Prefix(ip) : ip;
}

type Verdict = { status: number; message: string } | null;

async function reserveSlot(ip: string, deviceId: string): Promise<Verdict> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${sql.raw(String(RATE_LIMIT_LOCK_KEY))})`);

    const [counts] = await tx
      .select({
        global: sql<number>`count(*)::int`,
        ip: sql<number>`count(*) filter (where ${chatRequests.ip} = ${ip})::int`,
        device: sql<number>`count(*) filter (where ${chatRequests.deviceId} = ${deviceId})::int`,
        recent: sql<number>`count(*) filter (
          where (${chatRequests.ip} = ${ip} or ${chatRequests.deviceId} = ${deviceId})
          and ${chatRequests.createdAt} > now() - make_interval(secs => ${COOLDOWN_SECONDS})
        )::int`,
      })
      .from(chatRequests)
      .where(sql`${chatRequests.createdAt} > now() - interval '24 hours'`);

    if (counts.global >= GLOBAL_LIMIT_PER_DAY) {
      return {
        status: 429,
        message:
          "La limite quotidienne de génération de recettes a été atteinte pour l'ensemble des visiteurs. Réessayez demain.",
      };
    }
    if (counts.ip >= IP_LIMIT_PER_DAY || counts.device >= DEVICE_LIMIT_PER_DAY) {
      return {
        status: 429,
        message: "Vous avez atteint la limite de génération de recettes pour aujourd'hui. Réessayez demain.",
      };
    }
    if (counts.recent > 0) {
      return {
        status: 429,
        message: `Merci de patienter ${COOLDOWN_SECONDS} secondes entre deux générations.`,
      };
    }

    await tx.insert(chatRequests).values({ ip, deviceId });
    return null;
  });
}

export async function POST(request: NextRequest) {
  const deviceId = request.cookies.get(DEVICE_COOKIE)?.value;
  if (!isValidDeviceId(deviceId)) {
    return new Response("Session invalide. Rechargez la page puis réessayez.", { status: 403 });
  }

  const verdict = await reserveSlot(getClientIp(request), deviceId);
  if (verdict) {
    return new Response(verdict.message, { status: verdict.status });
  }

  const allIngredients = await db.select().from(ingredients).limit(100);
  const ingredientList = allIngredients
    .map((i) => `${i.name} (${i.quantity})`)
    .join(", ");

  const result = streamText({
    model: openai("gpt-4.1-mini"),
    maxOutputTokens: 4000,
    system: `Tu es un chef cuisinier étoilé qui rédige des recettes précises, savoureuses et détaillées.

Ingrédients disponibles :
${ingredientList}

Génère EXACTEMENT 3 recettes en JSON pur, sans markdown, sans texte autour :
{
  "recipes": [
    {
      "title": "Nom du plat précis et appétissant",
      "description": "2-3 phrases évocatrices : texture, saveurs, occasion idéale. Donne envie.",
      "prepTime": "35 min",
      "ingredients": [
        "200g de pâtes (poids exact)",
        "2 gousses d'ail, émincées finement",
        "1 c. à s. d'huile d'olive extra vierge",
        "Sel fin et poivre noir fraîchement moulu"
      ],
      "steps": [
        "Étape courte mais précise avec geste technique si nécessaire (ex: faire revenir à feu vif 2 min jusqu'à coloration dorée).",
        "Chaque étape = une action. Minimum 5 étapes, idéalement 6-8.",
        "Inclure températures (180°C), durées (10 min), textures attendues (jusqu'à ce que la sauce nappe la cuillère).",
        "Dernière étape : dressage et conseil de dégustation."
      ]
    }
  ]
}

Règles strictes :
- Utilise UNIQUEMENT les ingrédients listés, tu peux supposer sel, poivre, eau et matières grasses basiques
- Quantités précises pour chaque ingrédient
- Steps détaillés : gestes, durées, températures, textures visuelles
- Description évocatrice, pas générique
- JSON valide uniquement, rien d'autre`,

    prompt: "Génère les 3 recettes avec les ingrédients disponibles.",

    onFinish: async ({ text }) => {
      try {
        const clean = text.replace(/```json|```/g, "").trim();
        const raw = JSON.parse(clean);

        type RecipeInput = Omit<Recipe, "id" | "image" | "imageStatus">;

        const recipeList: RecipeInput[] = Array.isArray(raw)
          ? raw
          : Array.isArray(raw.recipes)
          ? raw.recipes
          : (() => { throw new Error(`Format inattendu : ${JSON.stringify(raw).slice(0, 200)}`); })();

        const insertedRows = await Promise.all(
          recipeList.slice(0, 3).map((recipe) =>
            db
              .insert(recipes)
              .values({
                title: recipe.title,
                description: recipe.description,
                prepTime: recipe.prepTime,
                ingredients: JSON.stringify(recipe.ingredients),
                steps: JSON.stringify(recipe.steps),
                imageStatus: "loading",
              })
              .returning({ id: recipes.id, title: recipes.title })
          )
        );

        const openaiClient = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

        insertedRows.forEach((rows, index) => {
          const row = rows[0];
          const recipe = recipeList[index];

          openaiClient.images.generate({
            model: "gpt-image-1",
            prompt: `Food photography of ${recipe.title}, ${recipe.description}, natural lighting, appetizing`,
            n: 1,
            size: "1024x1024",
          })
            .then(async (response) => {
              const b64 = response.data?.[0]?.b64_json;
              if (!b64) throw new Error("b64_json manquant dans la réponse");
              console.log("✅ Image générée pour :", row.title);
              await db
                .update(recipes)
                .set({
                  image: `data:image/png;base64,${b64}`,
                  imageStatus: "ready",
                })
                .where(eq(recipes.id, row.id));
            })
            .catch(async (err: unknown) => {
              console.error("❌ Erreur génération image :", err);
              await db
                .update(recipes)
                .set({ imageStatus: "error" })
                .where(eq(recipes.id, row.id));
            });
        });
      } catch (err) {
        console.error("Erreur sauvegarde recettes :", err);
      }
    },
  });

  return result.toUIMessageStreamResponse();
}
