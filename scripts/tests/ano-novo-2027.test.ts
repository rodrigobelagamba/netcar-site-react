import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  NEW_YEAR_CONFIG_URL,
  getNewYearState,
  isNewYearEnabled,
  newYearWhatsAppMessages,
  nextNewYearCheck,
} from "../../src/features/ano-novo-2027/config";
import { SITE_WHATSAPP_PREFIX } from "../../src/lib/whatsappMessages";

const file = JSON.parse(
  readFileSync(
    new URL(`../../public${NEW_YEAR_CONFIG_URL}`, import.meta.url),
    "utf8",
  ),
);

test("só o JSON oficial habilitado ativa a campanha", () => {
  // Desligar a campanha com o script de emergência também precisa passar no CI.
  assert.equal(typeof file.enabled, "boolean");
  assert.equal(isNewYearEnabled(file), file.enabled);
  const config = { ...file, enabled: true };
  assert.equal(isNewYearEnabled(config), true);
  for (const raw of [
    undefined,
    null,
    {},
    { ...config, id: "outra" },
    { ...config, enabled: false },
    { ...config, enabled: "true" },
    { ...config, startsAt: "2026-12-24T00:00:00-03:00" },
    { ...config, endsAt: "2027-01-31T00:00:00-03:00" },
    { ...config, timezone: "UTC" },
  ]) {
    assert.equal(isNewYearEnabled(raw), false);
    assert.equal(
      getNewYearState(isNewYearEnabled(raw), Date.parse("2026-12-30T17:00Z"))
        .active,
      false,
    );
  }
});

test("a janela abre sábado 26/12 às 9h e termina na reabertura de 04/01 às 9h, em Brasília", () => {
  const start = Date.parse("2026-12-26T12:00:00Z");
  const end = Date.parse("2027-01-04T12:00:00Z");
  assert.equal(getNewYearState(true, start - 1).active, false);
  assert.equal(getNewYearState(true, start).active, true);
  assert.equal(getNewYearState(true, end - 1).active, true);
  assert.equal(getNewYearState(true, end).active, false);
  assert.equal(getNewYearState(true, NaN).active, false);
  assert.equal(getNewYearState(true, end).countdownBadge, "");
});

test("a faixa informa o horário de sábado somente em 26/12 das 9h até as 16h30 de Brasília", () => {
  const opening = Date.parse("2026-12-26T12:00Z");
  const closing = Date.parse("2026-12-26T19:30Z");
  assert.equal(getNewYearState(true, opening - 1).showSaturdayHours, false);
  assert.equal(getNewYearState(true, opening).showSaturdayHours, true);
  assert.equal(getNewYearState(false, opening).showSaturdayHours, false);
  assert.equal(getNewYearState(true, closing - 1).showSaturdayHours, true);
  assert.equal(nextNewYearCheck(closing - 1), 1);
  assert.equal(getNewYearState(true, closing).showSaturdayHours, false);
  assert.equal(
    getNewYearState(true, Date.parse("2026-12-30T12:00Z")).showSaturdayHours,
    false,
  );
});

test("as duas lojas entram em recesso à meia-noite de 31/12 e reabrem às 9h de 04/01", () => {
  const close = Date.parse("2026-12-31T03:00Z");
  const reopen = Date.parse("2027-01-04T12:00Z");
  assert.equal(getNewYearState(true, close - 1).storesClosed, false);
  assert.equal(getNewYearState(true, close).storesClosed, true);
  assert.equal(getNewYearState(false, close).storesClosed, true);
  assert.equal(getNewYearState(true, reopen - 1).storesClosed, true);
  assert.equal(getNewYearState(true, reopen).storesClosed, false);
});

test("a ficha oferece apenas visitas em dias de atendimento e mantém o recesso sem rede", () => {
  const visits = (iso: string) =>
    getNewYearState(false, Date.parse(iso + "-03:00")).visitDays;
  assert.equal(visits("2026-12-26T08:59"), undefined);
  assert.deepEqual(visits("2026-12-26T09:00"), ["hoje"]);
  assert.deepEqual(visits("2026-12-26T16:30"), ["segunda"]);
  assert.deepEqual(visits("2026-12-27T11:00"), ["amanha"]);
  assert.deepEqual(visits("2026-12-28T10:00"), ["hoje", "amanha"]);
  assert.deepEqual(visits("2026-12-29T18:00"), ["amanha"]);
  assert.deepEqual(visits("2026-12-30T10:00"), ["hoje", "retorno"]);
  assert.deepEqual(visits("2026-12-30T18:00"), ["retorno"]);
  assert.deepEqual(visits("2026-12-31T09:00"), ["retorno"]);
  assert.deepEqual(visits("2027-01-02T10:00"), ["retorno"]);
  assert.deepEqual(visits("2027-01-04T08:59"), ["retorno"]);
  assert.equal(visits("2027-01-04T09:00"), undefined);
  assert.equal(nextNewYearCheck(Date.parse("2026-12-30T17:59:58-03:00")), 2000);
});

test("a contagem muda à meia-noite de Brasília independentemente do fuso do cliente", () => {
  const badge = (iso: string) =>
    getNewYearState(true, Date.parse(iso)).countdownBadge;
  assert.equal(badge("2026-12-26T12:00Z"), "Faltam 6 dias para 2027");
  assert.equal(badge("2026-12-31T02:59:59Z"), "Faltam 2 dias para 2027");
  assert.equal(badge("2026-12-31T03:00Z"), "Amanhã é 2027");
  const turn = Date.parse("2027-01-01T03:00Z");
  assert.equal(getNewYearState(true, turn - 1).hasTurned, false);
  assert.deepEqual(getNewYearState(true, turn), {
    active: true,
    showSaturdayHours: false,
    hasTurned: true,
    storesClosed: true,
    visitDays: ["retorno"],
    countdownBadge: "Feliz 2027!",
  });
  assert.equal(badge("2027-01-04T11:59Z"), "Feliz 2027!");
});

test("a aba aberta acorda no início, em cada mudança de dia e no fim sem aguardar o próximo minuto", () => {
  for (const iso of [
    "2026-12-26T12:00Z",
    "2026-12-27T03:00Z",
    "2026-12-31T03:00Z",
    "2027-01-01T03:00Z",
    "2027-01-04T12:00Z",
  ]) {
    assert.equal(nextNewYearCheck(Date.parse(iso) - 125), 125);
  }
  assert.equal(nextNewYearCheck(Date.parse("2027-01-01T03:00Z")), 60_000);
  assert.equal(nextNewYearCheck(Date.parse("2027-01-04T12:00Z")), null);
});

test("as mensagens do WhatsApp preservam a origem, o Ian, os filtros e a referência do veículo", () => {
  const messages = newYearWhatsAppMessages({
    vehicleLabel: "Honda HR-V EXL 2023",
    ref: { placa: "abc1d23" },
    filterSummary: "SUV até 120 mil",
  });

  for (const text of Object.values(messages)) {
    assert.ok(text.startsWith(SITE_WHATSAPP_PREFIX));
    assert.doesNotMatch(
      text,
      /ipva\s*gr[aá]tis|tanque\s*cheio|taxa\s*zero|desconto\s*de\s*r\$|undefined|\?\./i,
    );
  }
  assert.match(messages.homeIan, /Ian.*2027/);
  assert.match(messages.homeVehicleInquiry, /Honda HR-V EXL 2023/);
  assert.match(messages.homeVehicleInquiry, /Placa: ABC1D23/);
  assert.doesNotMatch(
    messages.homeVehicleInquiry,
    /troca|financiar|financiamento/i,
  );
  assert.match(messages.vehicleInquiry, /troca e financiamento/);
  assert.match(messages.vehicleInquiry, /Honda HR-V EXL 2023/);
  assert.match(messages.vehicleInquiry, /Placa: ABC1D23/);
  assert.match(messages.stockHelp, /SUV até 120 mil/);
  assert.doesNotMatch(
    newYearWhatsAppMessages().vehicleInquiry,
    /Placa:|undefined/,
  );
});
