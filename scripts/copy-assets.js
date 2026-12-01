// Copie les fichiers non-TypeScript (vues EJS, CSS, JS client, images,
// manifest) de src/ vers dist/. Sans cela, "tsc" ne produit que le code
// serveur et l'application deployee ne trouve ni ses pages ni ses styles.
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
for (const dir of ["views", "public"]) {
  const from = path.join(root, "src", dir);
  const to = path.join(root, "dist", dir);
  fs.rmSync(to, { recursive: true, force: true });
  fs.cpSync(from, to, { recursive: true });
  console.log(`copie : src/${dir} -> dist/${dir}`);
}
