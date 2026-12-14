import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { menuBlock } from "../../../tools/download_menu.mjs";

const root = new URL("../", import.meta.url);
const file = (path) => new URL(path, root);
const copy = { window: {} };
runInNewContext(readFileSync(file("link/copy.js"), "utf8"), copy);
const { downloads, ui } = copy.window.COPY;
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const build = digest(readFileSync(file("deck/deck.spec.json")));
const bootstrap = process.argv.includes("--bootstrap");
const variants = [
  ["gslides", "DECK (GOOGLE SLIDES).zip"],
  ["pptx", "DECK (EDITABLE).pptx"],
  ["pdf", "DECK.pdf"],
];

function item(key, deckName, inLink) {
  const { app, note, file: deliveryName } = downloads[key];
  const [tag, detail] = key === "gslides" ? note.split(". ") : ["", note];
  const bytes = bootstrap ? null : readFileSync(file("deck/" + deckName));
  const filename = inLink ? deliveryName : deckName;
  if (inLink) {
    mkdirSync(file("link/download/"), { recursive: true });
    copyFileSync(file("deck/" + deckName), file("link/download/" + encodeURIComponent(filename)));
  }
  return {
    title: app, detail, tag,
    href: (inLink ? "download/" : "") + encodeURIComponent(filename),
    download: filename,
    attrs: {
      "data-build": build,
      "data-sha256": bytes ? digest(bytes) : "",
      "data-bytes": bytes?.length ?? 0,
    },
  };
}

function stamp(path, start, end, entries) {
  const page = file(path), html = readFileSync(page, "utf8");
  const from = html.indexOf(start), to = html.indexOf(end);
  if (from < 0 || to < from) throw new Error("Missing Download menu markers in " + path);
  writeFileSync(page, html.slice(0, from + start.length) + "\n" +
    menuBlock(entries, { label: ui.download }) + "\n" + html.slice(to));
}

stamp("deck/deck.html", "<!-- DLGS:START -->", "<!-- DLGS:END -->",
  variants.filter(([key]) => !bootstrap || key === "pptx").map(([key, name]) => item(key, name, false)));
if (!bootstrap) {
  stamp("link/index.html", "<!-- HOUSE MENU -->", "<!-- END HOUSE MENU -->",
    variants.map(([key, name]) => item(key, name, true)));
}
