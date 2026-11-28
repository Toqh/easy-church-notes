import type { JSONContent } from "@tiptap/react";
import type { Passage } from "./types.ts";

const paragraph = (text: string): JSONContent => ({ type: "paragraph", content: [{ type: "text", text }] });

export function passageContent(passages: Passage[]): JSONContent[] {
  return passages.flatMap(passage => [{
    type: "scriptureBlock",
    attrs: {
      id: crypto.randomUUID(), reference: passage.reference,
      abbreviation: passage.version.abbreviation,
      copyright: passage.version.copyright ?? "",
      info: passage.version.provider === "api.bible" ? passage.version.info ?? "" : "",
      source: passage.version.provider === "api.bible" ? "API.Bible" : passage.version.provider === "bible-api" ? "" : "YouVersion",
      sourceUrl: passage.version.provider === "api.bible" ? "https://api.bible" : passage.version.provider === "bible-api" ? "" : passage.version.youversion_deep_link || `https://www.bible.com/versions/${passage.version.id}`,
      apiBibleToken: passage.fumsToken ?? "",
    },
    content: passage.content.split(/\n+/).filter(Boolean).map(paragraph),
  }, { type: "paragraph" }]);
}

export function contentText(value: unknown): string {
  if (!value || typeof value !== "object") return "";
  const node = value as { type?: unknown; text?: unknown; attrs?: Record<string, unknown>; content?: unknown };
  if (typeof node.text === "string") return node.text;
  const text = Array.isArray(node.content) ? node.content.map(contentText).join("\n") : "";
  return node.type === "scriptureBlock" && typeof node.attrs?.reference === "string"
    ? `${text}\n${node.attrs.reference} · ${node.attrs.abbreviation ?? ""}` : text;
}

// Move attribution out of verse text in quotations saved by the earlier editor.
// Ordinary user blockquotes are left alone.
export function migrateLegacyPassages(value: Record<string, unknown>): { content: Record<string, unknown>; changed: boolean } {
  const root = value as JSONContent;
  if (!Array.isArray(root.content)) return { content: value, changed: false };
  let changed = false;
  const content = root.content.map(node => {
    if (node.type !== "blockquote" || !Array.isArray(node.content) || node.content.length < 2) return node;
    const parts = node.content;
    const referenceIndex = parts.findIndex(part => {
      const child = part.content?.[0];
      return part.type === "paragraph" && typeof child?.text === "string" &&
        /^.+ · (?:KJV|ASV|WEB|NIV|NLT|AMP|[A-Z0-9]+)$/.test(child.text) &&
        child.marks?.some(mark => mark.type === "bold");
    });
    if (referenceIndex < 1) return node;
    const referenceLine = parts[referenceIndex].content?.[0]?.text ?? "";
    const [reference, abbreviation] = referenceLine.split(" · ");
    const last = parts.at(-1);
    const sourceLink = last?.content?.[0]?.marks?.find(mark => mark.type === "link")?.attrs?.href;
    const source = typeof sourceLink === "string" && sourceLink.includes("api.bible") ? "API.Bible"
      : typeof sourceLink === "string" && sourceLink.includes("bible.com") ? "YouVersion" : "";
    if (!source && !["KJV", "ASV", "WEB"].includes(abbreviation)) return node;
    const footer = parts.slice(referenceIndex + 1, source ? -1 : undefined).map(contentText).filter(Boolean);
    changed = true;
    return {
      type: "scriptureBlock",
      attrs: {
        id: crypto.randomUUID(), reference, abbreviation,
        copyright: footer[0] ?? "", info: footer.slice(1).join("\n"), source,
        sourceUrl: typeof sourceLink === "string" ? sourceLink : "",
        apiBibleToken: typeof node.attrs?.apiBibleToken === "string" ? node.attrs.apiBibleToken : "",
      },
      content: parts.slice(0, referenceIndex),
    };
  });
  return { content: changed ? { ...root, content } : value, changed };
}
