import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  DEFAULT_NATAL_2026_CONFIG,
  formatChristmasCountdownBadge,
  getDaysUntilChristmas,
  isNatalCampaignActive,
  isNatalHoursVisible,
  natalWhatsAppMessages,
  parseNatalCampaignConfig,
  readNatalPreviewOverride,
} from "../../src/features/natal-2026/config";
import { SITE_WHATSAPP_PREFIX } from "../../src/lib/whatsappMessages";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

test("public/campaigns/natal-2026.json matches 30/11 to 26/12 BRT window", () => {
  const raw = JSON.parse(
    readFileSync(resolve(root, "public/campaigns/natal-2026.json"), "utf8"),
  );
  const config = parseNatalCampaignConfig(raw);
  assert.equal(config.id, "natal-2026");
  assert.equal(config.enabled, true);
  assert.equal(config.startsAt, "2026-11-30T00:00:00-03:00");
  assert.equal(config.endsAt, "2026-12-26T00:00:00-03:00");
});

test("campaign activates automatically at 2026-11-30 00:00 BRT and shuts off at 2026-12-26 00:00 BRT", () => {
  const beforeStart = new Date("2026-11-29T23:59:59-03:00");
  const atStart = new Date("2026-11-30T00:00:00-03:00");
  const christmasNight = new Date("2026-12-25T23:59:59-03:00");
  const afterEnd = new Date("2026-12-26T00:00:00-03:00");

  assert.equal(isNatalCampaignActive(DEFAULT_NATAL_2026_CONFIG, beforeStart), false);
  assert.equal(isNatalCampaignActive(DEFAULT_NATAL_2026_CONFIG, atStart), true);
  assert.equal(isNatalCampaignActive(DEFAULT_NATAL_2026_CONFIG, christmasNight), true);
  assert.equal(isNatalCampaignActive(DEFAULT_NATAL_2026_CONFIG, afterEnd), false);
});

test("os horários de Natal aparecem de 22/12 até a reabertura de sábado às 9h de Brasília", () => {
  assert.equal(isNatalHoursVisible(new Date("2026-12-21T23:59:59-03:00")), false);
  assert.equal(isNatalHoursVisible(new Date("2026-12-22T00:00:00-03:00")), true);
  assert.equal(isNatalHoursVisible(new Date("2026-12-24T12:00:00-03:00")), true);
  assert.equal(isNatalHoursVisible(new Date("2026-12-25T12:00:00-03:00")), true);
  assert.equal(isNatalHoursVisible(new Date("2026-12-26T11:59:59Z")), true);
  assert.equal(isNatalHoursVisible(new Date("2026-12-26T12:00:00Z")), false);
  assert.equal(isNatalHoursVisible(new Date("2027-12-24T10:00:00-03:00")), false);
});

test("single kill switch (enabled: false) disables campaign immediately", () => {
  const disabled = { ...DEFAULT_NATAL_2026_CONFIG, enabled: false };
  const midDecember = new Date("2026-12-15T12:00:00-03:00");
  assert.equal(isNatalCampaignActive(disabled, midDecember), false);
});

test("preview query overrides (?natal=1 / ?natal=0) persist safely in sessionStorage", () => {
  const map = new Map<string, string>();
  const storage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };

  assert.equal(readNatalPreviewOverride("?natal=1", storage), "on");
  assert.equal(readNatalPreviewOverride("", storage), "on");
  assert.equal(
    isNatalCampaignActive(
      DEFAULT_NATAL_2026_CONFIG,
      new Date("2026-11-30T14:00:00-03:00"),
      "on",
    ),
    true,
  );

  assert.equal(readNatalPreviewOverride("?natal=0", storage), "off");
  assert.equal(readNatalPreviewOverride("", storage), null);
  assert.equal(
    isNatalCampaignActive(
      DEFAULT_NATAL_2026_CONFIG,
      new Date("2026-12-15T14:00:00-03:00"),
      "off",
    ),
    false,
  );
});

test("Christmas countdown badge reflects real days until December 25", () => {
  assert.equal(
    getDaysUntilChristmas(new Date("2026-12-01T10:00:00-03:00")),
    24,
  );
  assert.equal(
    formatChristmasCountdownBadge(new Date("2026-12-20T10:00:00-03:00")),
    "Últimos 5 dias antes do Natal",
  );
  assert.equal(
    formatChristmasCountdownBadge(new Date("2026-12-24T10:00:00-03:00")),
    "Véspera de Natal · Loja fechada",
  );
  assert.equal(
    formatChristmasCountdownBadge(new Date("2026-12-25T10:00:00-03:00")),
    "Feliz Natal · Loja fechada",
  );
  assert.equal(
    getDaysUntilChristmas(new Date("2026-12-26T00:00:00-03:00")),
    null,
  );
});

test("Christmas WhatsApp messages preserve site prefix, Ian context and vehicle plate without unapproved promos", () => {
  const messages = natalWhatsAppMessages({
    vehicleLabel: "Honda HR-V EXL 2023",
    ref: { placa: "abc1d23" },
    filterSummary: "SUV até 120 mil",
  });

  for (const text of Object.values(messages)) {
    assert.ok(
      text.startsWith(SITE_WHATSAPP_PREFIX),
      `Mensagem sem prefixo padrão do site: ${text}`,
    );
    assert.doesNotMatch(
      text,
      /ipva\s*gr[aá]tis|tanque\s*cheio|taxa\s*zero|desconto\s*de\s*r\$/i,
      `Mensagem não deve inventar benefício comercial não aprovado: ${text}`,
    );
  }

  assert.match(messages.vehicleInquiry, /Honda HR-V EXL 2023/);
  assert.match(messages.vehicleInquiry, /Placa: ABC1D23/);
  assert.match(messages.stockHelp, /SUV até 120 mil/);
});
