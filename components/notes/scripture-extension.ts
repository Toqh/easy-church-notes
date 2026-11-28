import { Mark, Node, mergeAttributes } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";

export const YellowHighlight = Mark.create({
  name: "yellowHighlight",
  parseHTML() { return [{ tag: "mark[data-note-highlight]" }]; },
  renderHTML({ HTMLAttributes }) { return ["mark", mergeAttributes(HTMLAttributes, { "data-note-highlight": "yellow", class: "note-highlight" }), 0]; },
  addCommands() {
    return {
      toggleYellowHighlight: () => ({ commands }) => commands.toggleMark(this.name),
    };
  },
});

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    yellowHighlight: { toggleYellowHighlight: () => ReturnType };
  }
}

function scriptureText(doc: ProseMirrorNode) {
  const blocks = new Map<string, string>();
  doc.descendants(node => {
    if (node.type.name === "scriptureBlock" && typeof node.attrs.id === "string") {
      blocks.set(node.attrs.id, node.textContent);
      return false;
    }
    return true;
  });
  return blocks;
}

export const ScriptureBlock = Node.create({
  name: "scriptureBlock",
  group: "block",
  content: "paragraph+",
  defining: true,
  isolating: true,
  addAttributes() {
    return Object.fromEntries(["id", "reference", "abbreviation", "copyright", "info", "source", "sourceUrl", "apiBibleToken"].map(name => [name, {
      default: "",
      parseHTML: (element: HTMLElement) => element.getAttribute(`data-${name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)}`) ?? "",
      renderHTML: (attrs: Record<string, string>) => ({ [`data-${name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)}`]: attrs[name] || "" }),
    }]));
  },
  parseHTML() { return [{ tag: "blockquote[data-scripture-block]", contentElement: ".scripture-verse-text" }]; },
  renderHTML({ node, HTMLAttributes }) {
    const attrs = node.attrs as Record<string, string>;
    const credit = [attrs.copyright, attrs.info].filter(Boolean).join(" · ");
    const source = attrs.sourceUrl ? ["a", { href: attrs.sourceUrl, target: "_blank", rel: "noopener noreferrer" }, attrs.source] : attrs.source;
    return ["blockquote", mergeAttributes(HTMLAttributes, { "data-scripture-block": "true", class: "scripture-block" }),
      ["div", { class: "scripture-verse-text" }, 0],
      ["cite", { class: "scripture-reference", contenteditable: "false" }, `${attrs.reference} · ${attrs.abbreviation}`],
      ...(credit || attrs.source ? [["small", { class: "scripture-credit", contenteditable: "false" }, credit, ...(attrs.source ? [" ", source] : [])]] : []),
    ];
  },
  addProseMirrorPlugins() {
    return [new Plugin({
      filterTransaction(transaction, state) {
        if (!transaction.docChanged) return true;
        const previous = scriptureText(state.doc);
        const next = scriptureText(transaction.doc);
        for (const [id, text] of previous) {
          if (next.has(id) && next.get(id) !== text) return false;
        }
        return true;
      },
    })];
  },
});
