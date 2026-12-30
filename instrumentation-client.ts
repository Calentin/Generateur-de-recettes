import { initBotId } from "botid/client/core";

// Vercel BotID : défi invisible exécuté dans le navigateur.
// Les requêtes vers ces routes portent une preuve que checkBotId() vérifie côté serveur :
// un script (curl, bot) qui appelle l'API directement est rejeté.
initBotId({
  protect: [
    { path: "/api/chat", method: "POST" },
    { path: "/api/ingredients", method: "POST" },
  ],
});
