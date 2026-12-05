// Both the editorial copy and the stock FAQs describe this option in these words.
const tradeChangePhrase = "possibilidade de troco";

export function splitTradeChangeMention(text) {
  const index = text.toLowerCase().indexOf(tradeChangePhrase);
  if (index === -1) return null;
  const end = index + tradeChangePhrase.length;
  return [text.slice(0, index), text.slice(index, end), text.slice(end)];
}

export function tradeChangeParagraphIndex(sections) {
  return sections.findIndex((section) =>
    section.type === "p" && section.text && splitTradeChangeMention(section.text),
  );
}
