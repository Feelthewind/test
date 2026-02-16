import { OpenApiGeneratorV31 } from "@asteasolutions/zod-to-openapi";
import { registry } from "./registry.js";

export function generateDocument() {
  const generator = new OpenApiGeneratorV31(registry.definitions);

  return generator.generateDocument({
    openapi: "3.1.0",
    info: {
      title: "Order API",
      version: "1.0.0",
      description: "Order management API",
    },
    servers: [{ url: "http://localhost:3000" }],
  });
}
