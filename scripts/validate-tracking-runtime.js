#!/usr/bin/env node

/** Executa o bootstrap das tags sem rede para impedir regressões nas filas. */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(root, "index.html"), "utf8");
const inlineScripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
const bootstrap = inlineScripts.find((match) =>
  match[1].includes("loadDeferredAnalytics"),
)?.[1];

if (!bootstrap) {
  console.error("Bootstrap das tags não encontrado no index.html.");
  process.exit(1);
}

const insertedScripts = [];
const listeners = new Map();
const storage = new Map();
let idleCallback;
let timeoutCallback;
let timeoutDelay;

const firstScript = {
  parentNode: {
    insertBefore(node) {
      insertedScripts.push(node);
    },
  },
};

const context = {
  console,
  URL,
  Date,
  location: { pathname: "/", search: "" },
  dataLayer: [],
  document: {
    referrer: "https://chatgpt.com/",
    readyState: "loading",
    addEventListener(name, callback) { listeners.set(name, callback); },
    removeEventListener(name) { listeners.delete(name); },
    getElementsByTagName: () => [firstScript],
    createElement: () => ({ async: false, src: "", onerror: undefined }),
    querySelector: () => null,
    head: {
      appendChild(node) {
        insertedScripts.push(node);
      },
    },
  },
  sessionStorage: {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, String(value)),
  },
  localStorage: {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: (key) => storage.delete(key),
  },
  addEventListener(name, callback) {
    listeners.set(name, callback);
  },
  removeEventListener(name) {
    listeners.delete(name);
  },
  requestIdleCallback(callback) {
    idleCallback = callback;
  },
  setTimeout(callback, delay) {
    timeoutCallback = callback;
    timeoutDelay = delay;
    return 1;
  },
  clearTimeout() {},
};
context.window = context;

runInNewContext(bootstrap, context, { filename: "index.html#tracking" });

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

assert(typeof context.fbq === "function", "fila fbq não foi criada");
assert(
  context.fbq.queue.some(
    (event) => event[0] === "consent" && event[1] === "revoke",
  ),
  "Meta Pixel não iniciou com consentimento revogado",
);
assert(
  !context.fbq.queue.some(
    (event) => event[0] === "init" || event[0] === "track",
  ),
  "Meta inicializou ou mediu PageView antes do consentimento",
);
assert(
  !context.dataLayer.some((event) => event?.event === "ai_referral") &&
    !storage.has("ai_ref_tracked"),
  "referencia de IA foi medida ou persistida antes do consentimento",
);
assert(
  typeof listeners.get("load") === "function",
  "carregamento adiado não aguardou o load",
);

listeners.get("load")();
assert(
  typeof timeoutCallback === "function" && timeoutDelay >= 7000,
  "tags não respeitam a janela crítica após o load",
);
assert(
  insertedScripts.length === 0,
  "tags carregaram durante a primeira pintura",
);
timeoutCallback();
assert(
  typeof idleCallback === "function",
  "carregamento ocioso não foi agendado após a janela crítica",
);
idleCallback();

let sources = insertedScripts.map((script) => script.src);
assert(
  sources.some((src) => src.includes("gtm.js?id=GTM-M8MZRTL9")),
  "GTM não foi carregado",
);
assert(
  !sources.includes("https://www.googletagmanager.com/gtag/js?id=G-MGPNBDNQ9G"),
  "bootstrap inseriu fallback direto sem falha de carregamento do GTM",
);
assert(
  !sources.includes("https://connect.facebook.net/en_US/fbevents.js"),
  "biblioteca do Meta Pixel carregou antes do consentimento",
);
assert(
  context.dataLayer.some(
    (event) => event?.event === "gtm.js" && event["gtm.start"],
  ),
  "evento inicial do GTM ausente",
);

assert(
  typeof context.netcarSetPrivacyConsent === "function",
  "controle de consentimento não foi exposto para a interface",
);
context.netcarSetPrivacyConsent("accepted");
sources = insertedScripts.map((script) => script.src);
assert(
  storage.get("nc_privacy_consent_v1") === "accepted",
  "aceite de privacidade não foi persistido",
);
assert(
  context.dataLayer.some(
    (event) => event?.event === "ai_referral" && event.ai_source === "ChatGPT",
  ) && storage.get("ai_ref_tracked") === "1",
  "referencia de IA não foi medida depois do consentimento",
);
assert(
  context.fbq.queue.some(
    (event) => event[0] === "consent" && event[1] === "grant",
  ),
  "consentimento do Meta não foi concedido após aceite",
);
assert(
  context.fbq.queue.filter(
    (event) => event[0] === "init" && event[1] === "367657940934075",
  ).length === 1,
  "Meta Pixel não inicializou exatamente uma vez após aceite",
);
assert(
  context.fbq.queue.filter(
    (event) => event[0] === "track" && event[1] === "PageView",
  ).length === 1,
  "PageView do Meta não entrou exatamente uma vez após aceite",
);
assert(
  sources.includes("https://connect.facebook.net/en_US/fbevents.js"),
  "biblioteca do Meta Pixel não carregou após consentimento",
);

const scriptCount = insertedScripts.length;
context.loadDeferredAnalytics();
assert(
  insertedScripts.length === scriptCount,
  "bootstrap duplicou as bibliotecas de monitoramento",
);

const gtmScript = insertedScripts.find((script) =>
  script.src.includes("gtm.js?id=GTM-M8MZRTL9"),
);
assert(
  typeof gtmScript?.onerror === "function",
  "fallback do GA4 ausente no GTM",
);
gtmScript.onerror();
assert(
  insertedScripts.some(
    (script) =>
      script.src === "https://www.googletagmanager.com/gtag/js?id=G-MGPNBDNQ9G",
  ),
  "GA4 direto não carregou quando o GTM falhou",
);
const fallbackScriptCount = insertedScripts.length;
gtmScript.onerror();
assert(
  insertedScripts.length === fallbackScriptCount,
  "fallback do GA4 carregou mais de uma vez",
);

// Primeira intenção comercial antes do load, inclusive quando o app fica
// oculto para abrir o WhatsApp antes do próximo quadro.
for (const exit of ["paint", "hidden", "pagehide", "timeout", "revoked"]) {
  insertedScripts.length = 0;
  listeners.clear();
  let frame;
  storage.set("nc_privacy_consent_v1", "accepted");
  const page = {
    ...context,
    document: { ...context.document, hidden: false },
    dataLayer: [],
    fbq: undefined,
    __netcarAnalyticsLoaded: false,
    __netcarMetaLoaded: false,
    requestAnimationFrame(callback) { frame = callback; },
  };
  page.window = page;
  runInNewContext(bootstrap, page);
  listeners.get("pointerdown")();
  assert(!listeners.has("click"), "um segundo gesto pode reiniciar as tags");
  listeners.get("load")();
  assert(timeoutDelay === 350, "o load substituiu o limite do primeiro gesto");
  assert(page.__netcarMetaLoaded && page.fbq.queue.some(([op]) => op === "init"),
    "fila com consentimento precisa aceitar o primeiro contato");
  page.fbq("track", "Contact");
  page.dataLayer.push({ event: "whatsapp_click" });
  assert(insertedScripts.length === 0, "biblioteca inserida durante o gesto");
  const limit = timeoutCallback;
  if (exit === "revoked") page.netcarSetPrivacyConsent("essential");
  if (exit === "pagehide") listeners.get("pagehide")();
  else if (exit === "hidden") {
    page.document.hidden = true;
    listeners.get("visibilitychange")();
  } else if (exit === "timeout") limit();
  else {
    frame();
    assert(timeoutDelay === 0 && insertedScripts.length === 0, "as tags devem aguardar a pintura");
    timeoutCallback();
  }
  assert(insertedScripts.length === (exit === "revoked" ? 1 : 2), "disparo incorreto: " + exit);
  frame();
  limit();
  assert(insertedScripts.filter(s => s.src.includes("/gtm.js")).length === 1, "GTM duplicado");
  assert(page.dataLayer.filter(e => e.event === "gtm.js").length === 1, "gtm.start duplicado");
  assert(page.fbq.queue.filter(([, event]) => event === "Contact").length === 1, "contato duplicado");
  assert(!listeners.has("pagehide") && !listeners.has("visibilitychange"), "listeners pendentes");
}

console.log(
  "Tags validadas em runtime: consentimento bloqueia Meta até o aceite, GTM carrega uma vez e GA4 direto fica como fallback.",
);
