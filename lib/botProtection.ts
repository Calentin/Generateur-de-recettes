import { checkBotId } from "botid/server";

// Renvoie une réponse 403 si la requête vient d'un bot, sinon null.
// En développement local, checkBotId() considère toujours la requête comme humaine.
export async function rejectBots(): Promise<Response | null> {
  const verification = await checkBotId();
  if (verification.isBot) {
    return new Response("Accès refusé.", { status: 403 });
  }
  return null;
}
