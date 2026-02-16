import { Express } from "express";
import swaggerUi from "swagger-ui-express";
import { generateDocument } from "./generator.js";

export function serveDocs(app: Express) {
  const document = generateDocument();

  app.get("/openapi.json", (_req, res) => {
    res.json(document);
  });

  app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(document));
}
