function normalized(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .trim();
}

function canonicalModel(value) {
  return normalized(value)
    .replace(/^H\s*R\s*V(?=\s|$)/, "HRV")
    .replace(/^W\s*R\s*V(?=\s|$)/, "WRV")
    .replace(/^T\s*CROSS(?=\s|$)/, "T CROSS")
    .replace(/^TIGGO\s*5\s*X(?=\s|$)/, "TIGGO 5X")
    .replace(/^TIGGO\s*8(?=\s|$)/, "TIGGO 8")
    .replace(/^KWID E\s*TECH(?=\s|$)/, "KWID E TECH");
}

/**
 * Match a model family or full version at the start of the model field.
 * Only known spacing aliases are collapsed: HB20S is not HB20 and CROSSFOX
 * is not FOX. Category filters still distinguish families such as Onix/Plus.
 * The optional brand supports records whose fallback name includes the brand.
 */
export function matchesLandingModel(value, filter, brand = "") {
  let model = normalized(value);
  const brandPrefix = normalized(brand);
  if (brandPrefix && model.startsWith(`${brandPrefix} `)) {
    model = model.slice(brandPrefix.length + 1);
  }
  model = canonicalModel(model);
  const prefix = canonicalModel(filter);
  // The electric E-Tech has a separate product identity from the Kwid hatch.
  if (prefix === "KWID" && /^KWID E TECH(?: |$)/.test(model)) return false;
  // Corolla Cross is a separate family even when the source category is wrong.
  if (prefix === "COROLLA" && /^COROLLA CROSS(?: |$)/.test(model)) return false;
  if (prefix === "CORSA SEDAN" && /\bCLASSIC\b/.test(model)) return false;
  return Boolean(
    prefix && (model === prefix || model.startsWith(`${prefix} `)),
  );
}
