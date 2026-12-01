import { env } from "./config/env";
import app from "./app";
import { bootstrapAdmin } from "./bootstrap";

// 0.0.0.0 : indispensable en hebergement (conteneur), sinon le service n'est
// pas joignable depuis l'exterieur du conteneur.
app.listen(Number(env.PORT), "0.0.0.0", () => {
  console.log(`InnovaNet demarre sur le port ${env.PORT} (${env.NODE_ENV})`);
  bootstrapAdmin().catch((err) => console.error("Creation auto de l'admin impossible :", err));
});

// Filet de securite : consigne clairement toute erreur qui echapperait
// meme a express-async-errors (ex: un probleme survenant hors d'une
// requete HTTP, comme une perte de connexion a la base). Sans ceci, Node
// afficherait juste une pile d'erreur brute et s'arreterait sans
// explication claire dans les journaux.
process.on("unhandledRejection", (reason) => {
  console.error("Erreur non geree (unhandledRejection) :", reason);
});

process.on("uncaughtException", (err) => {
  console.error("Erreur non geree (uncaughtException) :", err);
});
