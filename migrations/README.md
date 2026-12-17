Data migrations. When an update changes how games or settings are saved, add a file here:

  002-short-name.mjs   exports  default async function (dataDir) { ... }

The number is the data version the file brings data/ up to, starting at 2 (today's format is 1).
On the first start of the new version, migrate.mjs copies every data/*.json file to data/trash/migration-<date>/,
then runs each file above the saved version, in order, and records the new number in data/meta.json.
A migration must only read and write files inside dataDir. Game folders in Documents are never touched.
