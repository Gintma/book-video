import {parse, serialize} from "parse5";
import {sha256} from "./hash.mjs";

function normalizeNode(node) {
  if (Array.isArray(node.attrs)) {
    node.attrs = node.attrs
      .filter((attribute) => attribute.name !== "data-hf-id")
      .sort((left, right) => left.name.localeCompare(right.name));
  }
  if (Array.isArray(node.childNodes)) {
    node.childNodes = node.childNodes.filter(
      (child) => child.nodeName !== "#text" || child.value.trim() !== "",
    );
    node.childNodes.forEach(normalizeNode);
  }
  if (node.content) normalizeNode(node.content);
}

export function semanticHtmlHash(source) {
  const document = parse(source);
  normalizeNode(document);
  return sha256(Buffer.from(serialize(document)));
}
