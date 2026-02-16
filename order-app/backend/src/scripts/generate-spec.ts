import { writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { generateDocument } from "../openapi/generator.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outPath = resolve(__dirname, "../../openapi.json");

const document = generateDocument();
writeFileSync(outPath, JSON.stringify(document, null, 2) + "\n");

console.log(`OpenAPI spec written to ${outPath}`);
