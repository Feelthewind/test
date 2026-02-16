import { readFileSync } from "node:fs";

export function loadSpec(name: string) {
  return JSON.parse(readFileSync(`domain-spec/${name}`, "utf-8"));
}
