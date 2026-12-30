import assert from "node:assert/strict";
import { test } from "node:test";
import React from "react";
import { create } from "react-test-renderer";
import { VehicleWhatsAppShortcuts } from "../../src/modules/detalhes/components/VehicleWhatsAppShortcuts";
import { vehicleWhatsAppRef } from "../../src/lib/vehicleWhatsAppRef";
import { appendWaRefToUrl } from "../../src/lib/waTracking";
import { SITE_WHATSAPP_PREFIX } from "../../src/lib/whatsappMessages";

const vehicle = {
  vehicleId: "12345",
  vehicleLabel: "PEUGEOT 208 STYLE 2024",
  price: 74900,
  phone: "(51) 99999-0000",
  pending: false,
  waRef: vehicleWhatsAppRef({ placa: "ABC1D23" }),
};

test("mobile shortcuts carry the specific vehicle and distinct WhatsApp intents", () => {
  const view = create(<VehicleWhatsAppShortcuts {...vehicle} />);
  const group = view.root.findByProps({ role: "group" });
  assert.match(group.props.className, /sm:hidden/);
  const links = group.findAllByType("a");
  assert.deepEqual(links.map(({ props }) => props["data-wa-intent"]), [
    "vehicle_inquiry", "simulate_finance",
  ]);
  for (const { props } of links) {
    assert.equal(props["data-wa-source"], "detalhe_mobile");
    assert.equal(props["data-wa-vehicle-id"], vehicle.vehicleId);
    assert.equal(props["data-wa-vehicle-name"], vehicle.vehicleLabel);
    assert.equal(props.onClick, undefined, "only the global listener measures a click");
    assert.equal(props.target, "_blank");
    assert.equal(props.rel, "noopener noreferrer");
    assert.match(props.className, /min-h-12/);
    assert.match(props["aria-label"], /WhatsApp/);
    const url = new URL(props.href);
    assert.equal(url.origin + url.pathname, "https://wa.me/5551999990000");
    const text = url.searchParams.get("text")!;
    assert.ok(text.startsWith(SITE_WHATSAPP_PREFIX));
    assert.ok(text.includes(vehicle.vehicleLabel));
    assert.match(text, /Placa: ABC-XX23$/);
    assert.doesNotMatch(text, /ABC1D23/);
    if (props["data-wa-intent"] === "vehicle_inquiry") {
      assert.match(text, /ainda está disponível/);
    } else {
      assert.match(text, /parcelas do financiamento/);
      assert.doesNotMatch(text, /R\$|\d+x|sem entrada/);
    }
    // A second gesture replaces the tracking marker, never the plate.
    const first = appendWaRefToUrl(props.href, { clickId: "one", waRef: "O2345678" });
    const next = appendWaRefToUrl(first, { clickId: "two", waRef: "O8765432" });
    assert.equal(new URL(next).searchParams.get("text"), `${text} - (O8765432).`);
  }
  view.unmount();
});

test("a sold or unidentified vehicle and missing destination expose no contact link", () => {
  for (const values of [
    { price: 0 }, { price: -1 }, { price: NaN }, { vehicleId: "" },
    { vehicleLabel: "" }, { phone: "" }, { phone: "123" }, { pending: true },
  ]) {
    const view = create(<VehicleWhatsAppShortcuts {...vehicle} {...values} />);
    assert.equal(view.root.findAllByType("a").length, 0);
    view.unmount();
  }
});

test("navigation replaces the previous vehicle, number, plate and message together", () => {
  const view = create(<VehicleWhatsAppShortcuts {...vehicle} />);
  view.update(
    <VehicleWhatsAppShortcuts
      {...vehicle}
      vehicleId="23456"
      vehicleLabel="FIAT ARGO 2025"
      phone="5551999997777"
      waRef={{}}
    />,
  );
  for (const { props } of view.root.findAllByType("a")) {
    const url = new URL(props.href);
    assert.equal(url.pathname, "/5551999997777");
    assert.equal(props["data-wa-vehicle-id"], "23456");
    assert.match(url.searchParams.get("text")!, /FIAT ARGO 2025/);
    assert.doesNotMatch(url.searchParams.get("text")!, /PEUGEOT|Placa:/);
  }
  view.unmount();
});
