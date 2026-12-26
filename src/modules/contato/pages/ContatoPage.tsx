import { useState } from "react";
import { NewYearHoursNote, useNewYearCampaign } from "@/features/ano-novo-2027";
import { Phone, Mail, MapPin, Send, MessageCircle, Clock } from "lucide-react";
import { useDefaultMetaTags } from "@/hooks/useDefaultMetaTags";
import {
  usePhoneQuery,
  useAddressQuery,
  useWhatsAppQuery,
  useScheduleQuery,
} from "@/catalog";
import {
  buildWhatsAppUrl,
  contactFormWhatsAppMessage,
  resolveSiteWhatsAppMessage,
} from "@/lib/whatsappMessages";
import { openWhatsApp, trackContactFormSubmit } from "@/lib/analytics";
import { buildLojaMapsUrl } from "@/lib/formatters";
import { LazyLocalizacao } from "@/design-system/components/layout/LazyLocalizacao";
import { IanBot } from "@/design-system/components/layout/IanBot";

export function ContatoPage() {
  const { storesClosed } = useNewYearCampaign();
  useDefaultMetaTags(
    "Contato · 2 Lojas em Esteio/RS",
    "WhatsApp (51) 99729-3118. Av. Presidente Vargas 740 e 1106, Esteio/RS. Netcar Multimarcas.",
  );

  const [formData, setFormData] = useState({
    nome: "",
    email: "",
    telefone: "",
    assunto: "",
    mensagem: "",
  });

  const { data: phoneLoja1 } = usePhoneQuery("Loja1");
  const { data: phoneLoja2 } = usePhoneQuery("Loja2");
  const { data: addressLoja1 } = useAddressQuery("Loja1");
  const { data: addressLoja2 } = useAddressQuery("Loja2");
  const { data: whatsapp } = useWhatsAppQuery();
  const { data: schedule } = useScheduleQuery();
  const loja1Phone = phoneLoja1?.telefone || "5134737900";
  const loja2Phone = phoneLoja2?.telefone || "5130333900";
  const loja1Address =
    addressLoja1?.address || "Av. Presidente Vargas, 740 - Centro - Esteio/RS";
  const loja2Address =
    addressLoja2?.address || "Av. Presidente Vargas, 1106 - Centro - Esteio/RS";

  const formatPhone = (phone?: string) => {
    if (!phone) return "";
    const cleaned = phone.replace(/\D/g, "");
    if (cleaned.length === 11) {
      return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2, 7)}-${cleaned.slice(7)}`;
    }
    if (cleaned.length === 10) {
      return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2, 6)}-${cleaned.slice(6)}`;
    }
    return phone;
  };

  const phoneHref = (phone?: string) => {
    const digits = phone?.replace(/\D/g, "") ?? "";
    if (!digits) return "#";
    return `tel:+${digits.startsWith("55") ? digits : `55${digits}`}`;
  };

  const getWhatsAppLink = () => {
    if (!whatsapp?.numero) return "#";
    if (whatsapp.link) return whatsapp.link;
    const message = resolveSiteWhatsAppMessage(whatsapp.mensagem);
    return buildWhatsAppUrl(whatsapp.numero, message);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!whatsapp?.numero) {
      alert(
        "WhatsApp não disponível no momento. Por favor, tente novamente mais tarde.",
      );
      return;
    }
    const message = contactFormWhatsAppMessage(formData);
    const whatsappUrl = buildWhatsAppUrl(whatsapp.numero, message);
    trackContactFormSubmit();
    openWhatsApp(whatsappUrl, { source: "contato", intent: "contact_form" });
  };

  return (
    <main className="flex-1 pt-16 pb-24 overflow-x-hidden max-w-full bg-surface">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Hero */}
        <div className="text-center mb-16">
          <h1 className="text-4xl md:text-5xl font-bold text-fg mb-4">
            Fale com a Netcar
          </h1>
          <p className="text-muted-foreground text-lg max-w-md mx-auto">
            {storesClosed
              ? "Deixe sua mensagem pelo WhatsApp. As duas lojas reabrem em 04/01 às 9h."
              : "Use o WhatsApp, ligue para uma das lojas ou envie sua mensagem."}
          </p>
        </div>

        {/* Quick Contact Buttons */}
        <div className="flex flex-wrap justify-center gap-4 mb-16">
          <a
            href={getWhatsAppLink()}
            target="_blank"
            rel="noopener noreferrer"
            data-wa-source="contact_page"
            data-wa-intent="sales_contact"
            className="inline-flex items-center gap-3 bg-bg text-fg px-8 py-4 rounded-full font-semibold hover:bg-surface transition-colors shadow-lg"
          >
            <MessageCircle className="w-5 h-5 text-secondary" />
            WhatsApp
          </a>
          {!storesClosed && (
            <a
              href={phoneHref(loja1Phone)}
              data-phone-source="contact_quick_action"
              className="inline-flex items-center gap-3 bg-bg text-fg px-8 py-4 rounded-full font-semibold hover:bg-surface transition-colors shadow-lg"
            >
              <Phone className="w-5 h-5 text-primary" />
              {formatPhone(loja1Phone)}
            </a>
          )}
          <a
            href="mailto:contato@netcarmultimarcas.com.br"
            className="inline-flex items-center gap-3 bg-bg text-fg px-8 py-4 rounded-full font-semibold hover:bg-surface transition-colors shadow-lg"
          >
            <Mail className="w-5 h-5 text-muted-foreground" />
            E-mail
          </a>
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Form - Takes 2 columns */}
          <div className="lg:col-span-2 bg-bg rounded-3xl p-6 md:p-8 shadow-sm">
            <h2 className="text-2xl font-bold text-fg mb-1">
              Envie uma mensagem
            </h2>
            <p className="text-muted-foreground mb-5">
              Ao enviar, abrimos o WhatsApp com os dados preenchidos.
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label
                    htmlFor="contact-name"
                    className="block text-sm font-medium text-fg mb-2"
                  >
                    Nome
                  </label>
                  <input
                    id="contact-name"
                    name="name"
                    autoComplete="name"
                    type="text"
                    required
                    value={formData.nome}
                    onChange={(e) =>
                      setFormData({ ...formData, nome: e.target.value })
                    }
                    className="w-full bg-surface border-0 rounded-xl px-5 py-4 text-fg placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all"
                    placeholder="Seu nome completo"
                  />
                </div>
                <div>
                  <label
                    htmlFor="contact-phone"
                    className="block text-sm font-medium text-fg mb-2"
                  >
                    Telefone
                  </label>
                  <input
                    id="contact-phone"
                    name="phone"
                    autoComplete="tel"
                    inputMode="tel"
                    type="tel"
                    required
                    value={formData.telefone}
                    onChange={(e) =>
                      setFormData({ ...formData, telefone: e.target.value })
                    }
                    className="w-full bg-surface border-0 rounded-xl px-5 py-4 text-fg placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all"
                    placeholder="(00) 00000-0000"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="contact-email"
                  className="block text-sm font-medium text-fg mb-2"
                >
                  E-mail
                </label>
                <input
                  id="contact-email"
                  name="email"
                  autoComplete="email"
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
                  className="w-full bg-gray-50 border-0 rounded-xl px-5 py-4 text-fg placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all"
                  placeholder="seu@email.com"
                />
              </div>

              <div>
                <label
                  htmlFor="contact-subject"
                  className="block text-sm font-medium text-fg mb-2"
                >
                  Assunto
                </label>
                <input
                  id="contact-subject"
                  name="subject"
                  autoComplete="off"
                  type="text"
                  required
                  value={formData.assunto}
                  onChange={(e) =>
                    setFormData({ ...formData, assunto: e.target.value })
                  }
                  className="w-full bg-gray-50 border-0 rounded-xl px-5 py-4 text-fg placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all"
                  placeholder="Sobre o que deseja falar?"
                />
              </div>

              <div>
                <label
                  htmlFor="contact-message"
                  className="block text-sm font-medium text-fg mb-2"
                >
                  Mensagem
                </label>
                <textarea
                  id="contact-message"
                  name="message"
                  required
                  rows={3}
                  value={formData.mensagem}
                  onChange={(e) =>
                    setFormData({ ...formData, mensagem: e.target.value })
                  }
                  className="w-full bg-gray-50 border-0 rounded-xl px-5 py-4 text-fg placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all resize-none"
                  placeholder="Escreva sua mensagem..."
                />
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-2 bg-primary text-white px-8 py-4 rounded-xl font-semibold hover:bg-primary/90 transition-colors"
              >
                <Send className="w-4 h-4" />
                Enviar mensagem
              </button>
            </form>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Lojas */}
            <div className="bg-bg rounded-3xl p-8 shadow-sm">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                  <MapPin className="w-5 h-5 text-primary" />
                </div>
                <h3 className="text-lg font-bold text-fg">Visite a Netcar</h3>
              </div>

              <p className="mb-6 text-sm text-muted-foreground">
                A Netcar Multimarcas fica no nº 740 e a filial no nº 1106,
                com estoque e atendimento integrados. Confirme onde está o veículo
                antes da visita.
              </p>
              <div className="space-y-6">
                <div id="loja-1" className="scroll-mt-28 rounded-2xl border border-primary/15 bg-primary/5 p-4">
                  <a
                    href={buildLojaMapsUrl("Loja1")}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block group"
                  >
                    <p className="font-semibold text-fg group-hover:text-primary transition-colors">
                      Netcar Multimarcas
                    </p>
                    <p
                      className="text-muted-foreground text-sm"
                      dangerouslySetInnerHTML={{
                        __html: loja1Address.replace(/ - /g, "<br/>"),
                      }}
                    />
                  </a>
                  {loja1Phone && (
                    <a
                      href={phoneHref(loja1Phone)}
                      data-phone-source="contact_store_1"
                      className="mt-1 inline-flex text-primary text-sm font-medium hover:underline"
                    >
                      {formatPhone(loja1Phone)}
                    </a>
                  )}
                </div>

                <div className="h-px bg-border" />

                <div id="loja-2" className="scroll-mt-28">
                  <a
                    href={buildLojaMapsUrl("Loja2")}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block group"
                  >
                    <p className="font-semibold text-fg group-hover:text-primary transition-colors">
                      Filial
                    </p>
                    <p
                      className="text-muted-foreground text-sm"
                      dangerouslySetInnerHTML={{
                        __html: loja2Address.replace(/ - /g, "<br/>"),
                      }}
                    />
                  </a>
                  {loja2Phone && (
                    <a
                      href={phoneHref(loja2Phone)}
                      data-phone-source="contact_store_2"
                      className="mt-1 inline-flex text-primary text-sm font-medium hover:underline"
                    >
                      {formatPhone(loja2Phone)}
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* Horários */}
            <div className="bg-bg rounded-3xl p-8 shadow-sm">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center">
                  <Clock className="w-5 h-5 text-amber-500" />
                </div>
                <h3 className="text-lg font-bold text-fg">Horários</h3>
              </div>

              <div className="space-y-3 text-sm">
                <NewYearHoursNote />
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Seg a Sex</span>
                  <span className="font-semibold text-primary">
                    {schedule?.dias_semana || "9h às 18h"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Sábado</span>
                  <span className="font-semibold text-amber-500">
                    {schedule?.sabado || "9h às 16h30"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Jan-Fev (Sáb)</span>
                  <span className="font-semibold text-amber-500">
                    9h às 13h30
                  </span>
                </div>
                <div className="pt-4 mt-4 border-t border-border">
                  <p className="text-muted-foreground text-center text-xs">
                    Não fechamos ao meio-dia
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="w-full font-sans antialiased text-muted-foreground bg-muted py-12 px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16 space-y-8">
        <div className="container-main space-y-8">
          <LazyLocalizacao />
          <IanBot />
        </div>
      </div>
    </main>
  );
}
