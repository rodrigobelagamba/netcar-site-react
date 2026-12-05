export const regionalTradeChange: {
  readonly href: "/troca-com-troco";
  readonly label: string;
  readonly text: string;
};
export function splitTradeChangeMention(text: string): [string, string, string] | null;
export function tradeChangeParagraphIndex(sections: ReadonlyArray<{ type: string; text?: string }>): number;
