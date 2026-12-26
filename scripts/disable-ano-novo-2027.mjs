#!/usr/bin/env node

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const configPath = resolve(root, "public/campaigns/ano-novo-2027.json");
const current = JSON.parse(readFileSync(configPath, "utf8"));
const updated = { ...current, enabled: false };

writeFileSync(configPath, `${JSON.stringify(updated, null, 2)}\n`, "utf8");
console.log("Campanha Ano Novo 2027 desativada em public/campaigns/ano-novo-2027.json (enabled: false).");
