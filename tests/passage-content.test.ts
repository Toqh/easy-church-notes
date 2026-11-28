import { test } from "node:test";
import assert from "node:assert/strict";
import { contentText, migrateLegacyPassages, passageContent } from "../lib/notes/passage-content.ts";

test("inserted Scripture keeps the verse separate from its small attribution", () => {
  const nodes = passageContent([{ id: "JHN.3.16", reference: "John 3:16", content: "For God so loved the world.", version: { id: 1, abbreviation: "KJV", title: "King James Version", copyright: "Publisher credit", provider: "youversion" } }]);
  assert.equal(nodes[0].type, "scriptureBlock");
  assert.equal(nodes[0].content?.[0].content?.[0].text, "For God so loved the world.");
  assert.equal(nodes[0].attrs?.copyright, "Publisher credit");
  assert.equal(contentText({ type: "doc", content: nodes }).includes("John 3:16 · KJV"), true);
});

test("previously saved Bible quotations migrate while user blockquotes stay intact", () => {
  const old = { type: "doc", content: [
    { type: "blockquote", content: [
      { type: "paragraph", content: [{ type: "text", text: "For God so loved the world." }] },
      { type: "paragraph", content: [{ type: "text", text: "John 3:16 · NIV", marks: [{ type: "bold" }] }] },
      { type: "paragraph", content: [{ type: "text", text: "Publisher credit" }] },
      { type: "paragraph", content: [{ type: "text", text: "YouVersion · NIV", marks: [{ type: "link", attrs: { href: "https://www.bible.com/versions/111" } }] }] },
    ] },
    { type: "blockquote", content: [{ type: "paragraph", content: [{ type: "text", text: "My own quotation" }] }] },
  ] };
  const migrated = migrateLegacyPassages(old);
  assert.equal(migrated.changed, true);
  const content = migrated.content.content as Array<{ type: string; attrs?: Record<string, string>; content?: unknown[] }>;
  assert.equal(content[0].type, "scriptureBlock");
  assert.equal(content[0].attrs?.copyright, "Publisher credit");
  assert.equal(content[0].content?.length, 1);
  assert.equal(content[1].type, "blockquote");
  assert.equal(migrateLegacyPassages(migrated.content).changed, false);
});
