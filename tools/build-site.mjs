import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { COURSES, SITE } from "./courses.mjs";
import { KEPT_CARD_IDS } from "./lib/card-ids.mjs";
import { compareNumbers, NUMBER_KEY_SOURCE, NUMBER_SOURCE, numberFromKey, numberKey } from "./lib/numbers.mjs";
import { groupParts, pageBlocks, PHONE_SCREEN } from "./lib/parts.mjs";
import { renderPicture } from "./lib/pictures.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const webAppDir = path.join(root, "web-app");
const docsDir = path.join(root, "docs");

// The course being built, and the directories derived from it.
let course = null;
let vaultDir = "";
let outDir = "";
let generatedAssetDirs = [];

const collator = new Intl.Collator("he", { numeric: true, sensitivity: "base" });

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(fullPath);
    return [fullPath];
  });
}

function toPosix(filePath) {
  return filePath.split(path.sep).join("/");
}

function hashId(value) {
  return crypto.createHash("sha1").update(value).digest("hex").slice(0, 10);
}

function normalizeKey(value) {
  return String(value || "")
    .replace(/\.md$/i, "")
    .replaceAll("\\", "/")
    .trim()
    .normalize("NFKC")
    .toLocaleLowerCase("he");
}

function shouldPublish(filePath) {
  const rel = path.relative(vaultDir, filePath);
  const segments = rel.split(path.sep);
  if (!filePath.endsWith(".md")) return false;
  if (segments.some((segment) => segment.startsWith("."))) return false;
  if (segments[0] === "Templates") return false;
  if (segments[0] === "00 - מרכז הכספת" && segments[1] === "ניהול") return false;
  return true;
}

function parseFrontmatter(raw) {
  if (!raw.startsWith("---")) return { meta: {}, body: raw };
  const end = raw.indexOf("\n---", 3);
  if (end < 0) return { meta: {}, body: raw };
  const block = raw.slice(3, end).trim();
  const body = raw.slice(raw.indexOf("\n", end + 1) + 1);
  const meta = {};

  for (const line of block.split(/\r?\n/)) {
    const match = line.match(/^([^:]+):\s*(.*)$/);
    if (!match) continue;
    const [, key, value] = match;
    meta[key.trim()] = parseYamlValue(value.trim());
  }

  return { meta, body };
}

function parseYamlValue(value) {
  if (value.startsWith("[") && value.endsWith("]")) {
    return value
      .slice(1, -1)
      .split(",")
      .map((part) => part.trim().replace(/^["']|["']$/g, ""))
      .filter(Boolean);
  }
  return value.replace(/^["']|["']$/g, "");
}

function extractTitle(body, filePath) {
  const heading = body.match(/^#\s+(.+)$/m);
  if (heading) return stripInline(heading[1]).trim();
  return path.basename(filePath, ".md");
}

function extractHeadings(body) {
  return Array.from(body.matchAll(/^(#{2,4})\s+(.+)$/gm)).map((match) => ({
    level: match[1].length,
    title: stripInline(match[2]).trim()
  }));
}

// Heading ids. The same function is used for headings and for the
// "#heading" part of wiki links, so [[note#heading]] lands on the section.
function slugify(value) {
  const text = String(value || "")
    .replace(/\$\$?([^$]*)\$\$?/g, "$1")
    .replace(/\\[a-zA-Z]+/g, " ")
    .replace(/[{}^_\\]/g, " ")
    .normalize("NFKC")
    .toLocaleLowerCase("he")
    .replace(/[^\p{L}\p{N}\s.-]/gu, " ")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
  return text || "section";
}

function uniqueSlug(value) {
  const base = slugify(value);
  let slug = base;
  let counter = 2;
  while (renderContext.slugs.has(slug)) {
    slug = `${base}-${counter}`;
    counter += 1;
  }
  renderContext.slugs.add(slug);
  return slug;
}

function stripInline(value) {
  return String(value)
    .replace(/\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|([^\]]+))?\]\]/g, (_, target, label) => label || target)
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_`~]/g, "")
    .replace(/<[^>]+>/g, "");
}

function unitInfo(relPath) {
  const first = relPath.split("/")[0];
  const unitMatch = first.match(new RegExp(`^${course.unitWord}\\s+(\\d+)`));
  if (unitMatch) {
    const number = Number(unitMatch[1]);
    const title = course.unitTitles[number];
    return {
      unitId: `unit-${number}`,
      unitName: title ? `${course.unitWord} ${number} - ${title}` : first,
      unitVolume: course.unitVolumes[number] || "",
      unitOrder: number + 10
    };
  }
  if (first === "00 - מרכז הכספת") return { unitId: "center", unitName: "מרכז הכספת", unitOrder: 1 };
  // Exam questions sorted by topic: a group of its own, after the units.
  if (course.practiceDir && first === course.practiceDir) return { unitId: "practice", unitName: course.practiceTitle || first, unitOrder: 50 };
  if (!relPath.includes("/")) return { unitId: "overview", unitName: "שער ומקורות", unitOrder: 0 };
  return { unitId: "other", unitName: first, unitOrder: 99 };
}

function wordCount(value) {
  const text = stripMarkdown(value);
  return text.split(/\s+/).filter(Boolean).length;
}

function stripMarkdown(value) {
  return stripInline(
    String(value)
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/^---[\s\S]*?\n---/g, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/[#>|-]/g, " ")
      .replace(/\|/g, " ")
  )
    .replace(/\s+/g, " ")
    .trim();
}

function extractLinks(body) {
  return Array.from(body.matchAll(/\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|([^\]]+))?\]\]/g)).map((match) =>
    match[1].trim()
  );
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

// Inline text is HTML-escaped before links are parsed, so link parts must be
// unescaped to resolve them and must not be escaped a second time.
function unescapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&quot;", '"')
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");
}

function escapeAttribute(value) {
  return escapeHtml(value).replaceAll("'", "&#39;");
}

// Math is LTR content embedded in RTL Hebrew prose. It is wrapped in an
// isolated LTR element so the bidi algorithm never reorders or mirrors it,
// and it is tokenized before any Markdown processing so `*`, `_`, `[`, `|`
// inside TeX are never mistaken for emphasis, links or table cells.
function renderMathInline(tex) {
  return `<span class="math math-inline" dir="ltr">\\(${escapeHtml(tex.trim())}\\)</span>`;
}

function renderMathDisplay(tex, tag = "div") {
  return `<${tag} class="math math-display" dir="ltr">\\[${escapeHtml(tex.trim())}\\]</${tag}>`;
}

function findClosingDollar(text, from, delimiter) {
  for (let index = from; index < text.length; index += 1) {
    if (text[index] === "\\") {
      index += 1;
      continue;
    }
    if (text.startsWith(delimiter, index)) {
      if (delimiter === "$" && text[index + 1] === "$") continue;
      return index;
    }
  }
  return -1;
}

function protectMath(value, tokens) {
  const text = String(value);
  let output = "";
  let index = 0;

  while (index < text.length) {
    const char = text[index];
    if (char === "\\" && text[index + 1] === "$") {
      output += "$";
      index += 2;
      continue;
    }
    if (char !== "$") {
      output += char;
      index += 1;
      continue;
    }

    const display = text[index + 1] === "$";
    const delimiter = display ? "$$" : "$";
    const start = index + delimiter.length;
    const end = findClosingDollar(text, start, delimiter);
    const tex = end >= 0 ? text.slice(start, end) : "";

    if (end < 0 || !tex.trim()) {
      output += delimiter;
      index = start;
      continue;
    }

    const token = `@@MATH${tokens.length}@@`;
    tokens.push(display ? renderMathDisplay(tex, "span") : renderMathInline(tex));
    output += token;
    index = end + delimiter.length;
  }

  return output;
}

function renderInline(value, resolveLink) {
  const tokens = [];
  const mathTokens = [];
  let text = String(value).replace(/`([^`]+)`/g, (_, code) => {
    const token = `@@CODE${tokens.length}@@`;
    tokens.push(`<code dir="auto">${escapeHtml(code)}</code>`);
    return token;
  });

  text = protectMath(text, mathTokens);
  text = escapeHtml(text);

  text = text.replace(/!\[\[([^\]]+)\]\]/g, (_, rawTarget) => {
    const target = rawTarget.trim();
    return `<span class="dead-link">${escapeHtml(target)}</span>`;
  });

  text = text.replace(/\[\[([^\]|#]*)(?:#([^\]|]+))?(?:\|([^\]]+))?\]\]/g, (_, rawTarget, anchor, label) => {
    const target = unescapeHtml(rawTarget.trim());
    const page = target ? resolveLink(target) : renderContext.current;
    const textLabel = label || rawTarget.trim() || anchor || "";
    if (!page) return `<span class="dead-link" title="הדף אינו מתפרסם באתר">${textLabel}</span>`;
    const hash = anchor ? `/${encodeURIComponent(slugify(unescapeHtml(anchor)))}` : "";
    return `<a href="#/page/${page.id}${hash}">${textLabel}</a>`;
  });

  text = text.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, href) => {
    return `<img src="${escapeAttribute(unescapeHtml(href))}" alt="${alt}" loading="lazy" />`;
  });

  text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, href) => {
    const attributes = href.startsWith("#/") ? "" : ' target="_blank" rel="noreferrer"';
    return `<a href="${escapeAttribute(unescapeHtml(href))}"${attributes}>${label}</a>`;
  });

  text = text
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/__([^_]+)__/g, "<strong>$1</strong>")
    .replace(/(^|[^\*])\*([^*\n]+)\*/g, "$1<em>$2</em>");

  // Browsers may break a line on either side of an inline formula box, which
  // leaves a lone "." at the start of the next line or "ב-" dangling at the
  // end of the previous one. Keep a formula together with a Hebrew prefix
  // (ב-, ש-, של-), an opening bracket and trailing punctuation. The
  // punctuation is glued in an inner run of its own, so on a narrow screen
  // the prefix can still let go first (see markWideFormulas in app.js).
  text = text.replace(
    /((?<![א-ת])[א-ת]{1,4}[-־])?([(\[]?)(@@MATH\d+@@)([.,;:!?)\]]*)/g,
    (match, prefix = "", open = "", token, punctuation = "") => {
      if (!prefix && !open && !punctuation) return match;
      const core = `${open}${token}${punctuation}`;
      if (prefix && core !== token) return `<span class="nobr">${prefix}<span class="nobr">${core}</span></span>`;
      return `<span class="nobr">${prefix}${core}</span>`;
    }
  );

  mathTokens.forEach((html, index) => {
    text = text.replaceAll(`@@MATH${index}@@`, html);
  });
  tokens.forEach((html, index) => {
    text = text.replaceAll(`@@CODE${index}@@`, html);
  });

  return text;
}

function isDisplayMathStart(line) {
  return /^\s*\$\$/.test(line);
}

// Reads a $$ ... $$ block that starts at lines[index]. Returns the TeX, any
// text that follows the closing $$ on the same line, and the next line index.
function readDisplayMath(lines, index) {
  const first = lines[index].trim().slice(2);
  const sameLineEnd = findClosingDollar(first, 0, "$$");
  if (sameLineEnd >= 0) {
    return { tex: first.slice(0, sameLineEnd), rest: first.slice(sameLineEnd + 2).trim(), next: index + 1 };
  }

  const buffer = [first];
  let cursor = index + 1;
  while (cursor < lines.length) {
    const end = findClosingDollar(lines[cursor], 0, "$$");
    if (end >= 0) {
      buffer.push(lines[cursor].slice(0, end));
      return { tex: buffer.join("\n"), rest: lines[cursor].slice(end + 2).trim(), next: cursor + 1 };
    }
    buffer.push(lines[cursor]);
    cursor += 1;
  }
  return { tex: buffer.join("\n"), rest: "", next: cursor };
}

function indentOf(line) {
  return line.match(/^\s*/)[0].replace(/\t/g, "    ").length;
}

// Lists keep one level of nesting and accept indented continuation lines,
// so a long Hebrew bullet that wraps in the source stays one bullet.
function renderList(lines, start, resolveLink) {
  const itemPattern = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
  const baseIndent = indentOf(lines[start]);
  const ordered = /^\s*\d+[.)]\s+/.test(lines[start]);
  const items = [];
  let index = start;

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) break;
    const match = line.match(itemPattern);
    const indent = indentOf(line);

    if (match) {
      if (indent < baseIndent - 1) break;
      if (indent <= baseIndent + 1) {
        const sameKind = /^\d/.test(match[2]) === ordered;
        if (!sameKind) break;
        items.push({ text: match[3], children: [] });
        index += 1;
        continue;
      }
      if (items.length) {
        const nested = renderList(lines, index, resolveLink);
        items.at(-1).children.push(nested.html);
        index = nested.next;
        continue;
      }
    }

    if (indent > baseIndent && items.length && !isDisplayMathStart(line)) {
      items.at(-1).text += ` ${line.trim()}`;
      index += 1;
      continue;
    }

    break;
  }

  const tag = ordered ? "ol" : "ul";
  // A numbered list that resumes after a display formula ("2. ..." after
  // "$$...$$") keeps its numbering.
  const first = ordered ? Number(lines[start].match(/^\s*(\d+)/)[1]) : 1;
  const startAttr = ordered && first > 1 ? ` start="${first}"` : "";
  const body = items
    .map((item) => `<li${statementAttrs(item.text)}>${renderInline(item.text, resolveLink)}${item.children.join("")}</li>`)
    .join("");
  return { html: `<${tag}${startAttr}>${body}</${tag}>`, next: index };
}

function renderMarkdown(body, resolveLink) {
  const cleaned = body.replace(/<!--\s*codex-enhanced:[\s\S]*?-->/g, "").trim();
  const lines = cleaned.split(/\r?\n/);
  const html = [];
  let i = 0;
  let openProofs = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i += 1;
      continue;
    }

    // <!-- infi-demo: name --> places an interactive demo (assets/demos.js).
    // <!-- infi-picture: name --> places a still picture (tools/lib/pictures.mjs).
    // Both are invisible in Obsidian; other one-line HTML comments are dropped.
    // <!-- infi-proof: 2.12 --> ... <!-- /infi-proof --> marks the proof of a
    // theorem from the exam list for the study tools (step by step, puzzle).
    const comment = line.trim().match(/^<!--([\s\S]*?)-->$/);
    if (comment) {
      const directive = comment[1].trim();
      const demo = directive.match(/^infi-demo:\s*([\w-]+)\s*$/);
      const proof = directive.match(new RegExp(`^infi-proof:\\s*(${NUMBER_SOURCE})\\s*$`));
      // <!-- infi-mc: ג medium --> : the right option, then an optional level.
      const mc = directive.match(/^infi-mc:\s*([א-ת])(?:\s+(easy|medium|hard))?\s*$/);
      const picture = directive.match(/^infi-picture:\s*([\w-]+)\s*$/);
      if (demo) html.push(renderDemo(demo[1]));
      else if (picture) placePicture(html, picture[1]);
      else if (mc) html.push(`<div class="page-mc" data-mc-answer="${mc[1]}"${mc[2] ? ` data-mc-level="${mc[2]}"` : ""}></div>`);
      else if (/^infi-calm:\s*(breathe|pass)\s*$/.test(directive)) html.push(`<div class="calm-widget" data-calm="${directive.split(":")[1].trim()}"></div>`);
      else if (proof) {
        html.push(`<div class="proof" id="${proofAnchor(proof[1])}" data-proof="${proof[1]}">`);
        openProofs += 1;
      } else if (directive === "/infi-proof" && openProofs) {
        html.push("</div>");
        openProofs -= 1;
      }
      i += 1;
      continue;
    }

    // "question::answer" lines of a flashcards note become question cards.
    if (renderContext.current?.tags?.includes("flashcards") && FLASHCARD_LINE.test(line)) {
      const cards = [];
      while (i < lines.length && FLASHCARD_LINE.test(lines[i])) {
        const [, question, answer] = lines[i].match(FLASHCARD_LINE);
        cards.push(`<div class="qa-card"><p class="qa-q">${renderInline(question, resolveLink)}</p><p class="qa-a">${renderInline(answer, resolveLink)}</p></div>`);
        i += 1;
      }
      html.push(`<div class="qa-list">${cards.join("")}</div>`);
      continue;
    }

    const fence = line.match(/^```([\w-]*)\s*$/);
    if (fence) {
      const lang = fence[1] || "text";
      const block = [];
      i += 1;
      while (i < lines.length && !lines[i].startsWith("```")) {
        block.push(lines[i]);
        i += 1;
      }
      i += 1;
      html.push(renderCodeBlock(lang, block.join("\n")));
      continue;
    }

    if (isDisplayMathStart(line)) {
      const block = readDisplayMath(lines, i);
      if (block.tex.trim()) html.push(renderMathDisplay(block.tex));
      if (block.rest) html.push(`<p>${renderInline(block.rest, resolveLink)}</p>`);
      i = block.next;
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length;
      const raw = heading[2].trim() === "Dataview" ? "כל הדפים כאן" : heading[2].replace(/\s+#flashcards\S*/g, "");
      const content = markExamBadge(renderInline(raw, resolveLink));
      const id = level >= 2 && level <= 4 ? ` id="${escapeAttribute(uniqueSlug(heading[2]))}"` : "";
      html.push(`<h${level}${id}>${content}</h${level}>`);
      i += 1;
      continue;
    }

    if (/^---+$/.test(line.trim())) {
      html.push("<hr />");
      i += 1;
      continue;
    }

    if (isTableStart(lines, i)) {
      const tableLines = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        tableLines.push(lines[i]);
        i += 1;
      }
      html.push(renderTable(tableLines, resolveLink));
      continue;
    }

    if (/^\s*>\s?/.test(line)) {
      const quote = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quote.push(lines[i].replace(/^\s*>\s?/, ""));
        i += 1;
      }
      const first = quote.find((part) => part.trim()) || "";
      const typed = renderTypedCallout(quote, resolveLink);
      if (typed) {
        html.push(typed);
        continue;
      }
      const kind = /^\s*(\*\*)?מקור/.test(first) ? "callout callout-source" : "callout";
      html.push(`<blockquote class="${kind}">${renderMarkdown(quote.join("\n"), resolveLink)}</blockquote>`);
      continue;
    }

    if (/^\s*[-*+]\s+/.test(line) || /^\s*\d+[.)]\s+/.test(line)) {
      const list = renderList(lines, i, resolveLink);
      html.push(list.html);
      i = list.next;
      continue;
    }

    const paragraph = [line.trim()];
    i += 1;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^```/.test(lines[i]) &&
      !/^(#{1,6})\s+/.test(lines[i]) &&
      !/^---+$/.test(lines[i].trim()) &&
      !isTableStart(lines, i) &&
      !isDisplayMathStart(lines[i]) &&
      !/^\s*>\s?/.test(lines[i]) &&
      !/^\s*[-*+]\s+/.test(lines[i]) &&
      !/^\s*\d+[.)]\s+/.test(lines[i]) &&
      !/^\s*<!--[\s\S]*-->\s*$/.test(lines[i])
    ) {
      paragraph.push(lines[i].trim());
      i += 1;
    }
    html.push(`<p${statementAttrs(paragraph.join(" "))}>${renderInline(paragraph.join(" "), resolveLink)}</p>`);
  }
  while (openProofs > 0) {
    html.push("</div>");
    openProofs -= 1;
  }

  return html.join("\n");
}

function isTableStart(lines, index) {
  const current = lines[index]?.trim();
  const next = lines[index + 1]?.trim();
  return Boolean(current?.startsWith("|") && next && /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/.test(next));
}

function renderTable(lines, resolveLink) {
  const rows = lines
    .filter((_, index) => index !== 1)
    .map(splitTableRow);

  if (!rows.length) return "";
  const [head, ...body] = rows;
  return `<div class="table-wrap"><table>
    <thead><tr>${head.map((cell) => `<th>${renderInline(cell, resolveLink)}</th>`).join("")}</tr></thead>
    <tbody>${body.map((row) => `<tr>${row.map((cell) => `<td>${renderInline(cell, resolveLink)}</td>`).join("")}</tr>`).join("")}</tbody>
  </table></div>`;
}

function splitTableRow(line) {
  const cells = [];
  let cell = "";
  let inMath = false;
  const trimmed = line.trim();

  for (let index = 0; index < trimmed.length; index += 1) {
    const char = trimmed[index];
    const next = trimmed[index + 1];

    // Obsidian escapes a literal pipe inside a table cell as "\|". Keep it as
    // a plain "|" so MathJax draws |x| and not the norm symbol ‖x‖.
    if (char === "\\" && next === "|") {
      cell += "|";
      index += 1;
      continue;
    }

    if (char === "\\" && next) {
      cell += char + next;
      index += 1;
      continue;
    }

    if (char === "$") {
      inMath = !inMath;
      cell += char;
      continue;
    }

    if (char === "|" && !inMath) {
      cells.push(cell.trim());
      cell = "";
      continue;
    }

    cell += char;
  }

  cells.push(cell.trim());
  if (cells[0] === "") cells.shift();
  if (cells.at(-1) === "") cells.pop();
  return cells;
}

// Hebrew readers scan right to left, so left-to-right flowcharts are mirrored.
function rtlMermaid(code) {
  return code.replace(/^(\s*(?:flowchart|graph)\s+)LR\b/m, "$1RL");
}

// The page being rendered and the full page list, so Dataview blocks can be
// evaluated at build time instead of showing raw query code on the site.
const renderContext = { pages: [], current: null, slugs: new Set() };
const PLUGIN_MARKER = "<!--plugin-block-->";

// "(…, ברשימת המשפטים לבחינה)" in a heading becomes a visible badge.
function markExamBadge(html) {
  const badge = `<span class="badge badge-exam">ברשימה לבחינה</span>`;
  return html
    .replace(/\(([^()]*?),\s*ברשימת המשפטים לבחינה\)/g, (_, inner) => `(${inner}) ${badge}`)
    .replace(/\(ברשימת המשפטים לבחינה\)/g, badge)
    .replace(/—\s*ברשימת המשפטים לבחינה/g, badge);
}

// Wraps every h2 and the content up to the next h2 in a <section>, gives
// special sections a class, and drops sections that held only plugin blocks.
function sectionize(html) {
  const parts = html.split(/\n(?=<h2[ >])/);
  return parts
    .map((part) => {
      if (!part.startsWith("<h2")) return part.replaceAll(PLUGIN_MARKER, "");
      const heading = part.match(/^<h2[^>]*>([\s\S]*?)<\/h2>/);
      const id = (part.match(/^<h2 id="([^"]+)"/) || [])[1] || "";
      const body = part.slice(heading ? heading[0].length : 0);
      if (!body.replaceAll(PLUGIN_MARKER, "").trim()) return "";
      const title = (heading ? heading[1] : "").replace(/<[^>]+>/g, "");
      let kind = "note-section";
      let shown = part;
      if (/כרטיס דיוק/.test(title)) {
        kind += " section-card";
        // The notes keep their own name for this section; readers see a plain one.
        shown = part.replace(/^(<h2[^>]*>)\s*כרטיס דיוק/, "$1סיכום מהיר");
      }
      else if (/^\s*קשרים\s*$/.test(title)) kind += " section-related";
      else if (/בדיקת שליטה|חזרה|שלוש נקודות/.test(title)) kind += " section-review";
      const labelled = id ? ` aria-labelledby="${id}"` : "";
      return `<section class="${kind}"${labelled}>${shown.replaceAll(PLUGIN_MARKER, "")}</section>`;
    })
    .filter(Boolean)
    .join("\n");
}

// Obsidian-style typed callouts: "> [!simple]- title" opens a box. A "-"
// after the type makes it fold closed, "+" folds open; with neither it is a
// plain box. Unknown types fall back to an ordinary blockquote.
const calloutTypes = {
  simple: "במילים פשוטות",
  hint: "רמז",
  question: "השאלה",
  mistake: "טעויות נפוצות",
  graph: "רואים את זה בגרף",
  solution: "פתרון",
  exam: "במבחן",
  plan: "התוכנית בשלוש שורות",
  deep: "העמקה: אפשר לדלג בקריאה ראשונה"
};

// The "in one line" sentence of a plain-words box, shown on the folded box
// itself so a reader gets the gist without opening anything.
function oneLineTeaser(lines, resolveLink) {
  const first = lines.find((line) => line.trim());
  const match = first?.match(/^\s*\*\*בשורה אחת\*\*\s*:?\s*(.+)$/);
  return match ? renderInline(match[1].trim(), resolveLink) : "";
}

function renderTypedCallout(quote, resolveLink) {
  const start = quote.findIndex((part) => part.trim());
  const head = start < 0 ? null : quote[start].match(/^\s*\[!(\w+)\]([+-]?)\s*(.*)$/);
  // Keep an introductory example separate from the statement on review cards.
  if (head?.[1] === "intuition") {
    return `<blockquote class="callout callout-intuition">${renderMarkdown(quote.slice(start + 1).join("\n"), resolveLink)}</blockquote>`;
  }
  if (!head || !calloutTypes[head[1].toLowerCase()]) return null;
  const type = head[1].toLowerCase();
  const title = renderInline(head[3].trim() || calloutTypes[type], resolveLink);
  const body = renderMarkdown(quote.slice(start + 1).join("\n"), resolveLink);
  const cls = `callout callout-${type}`;
  if (!head[2]) {
    return `<div class="${cls}"><p class="callout-title">${title}</p><div class="callout-body">${body}</div></div>`;
  }
  // The first plain-words box of a note opens by itself, so a beginner meets
  // the intuition before folding anything open.
  const firstSimple = type === "simple" && !renderContext.openedSimple;
  if (firstSimple) renderContext.openedSimple = true;
  const open = head[2] === "+" || firstSimple ? " open" : "";
  const teaser = type === "simple" ? oneLineTeaser(quote.slice(start + 1), resolveLink) : "";
  const teaserHtml = teaser ? `<span class="callout-teaser">${teaser}</span>` : "";
  return `<details class="${cls}"${open}><summary class="callout-title"><span class="callout-title-text">${title}</span>${teaserHtml}</summary><div class="callout-body">${body}</div></details>`;
}

const pluginLabels = {
  "desmos-live": "גרף Desmos",
};

function pageFileName(page) {
  return path.basename(page.path, ".md");
}

// Supports the query shapes used in this vault:
//   LIST | TABLE ...  FROM "folder" [OR "folder" ...] | FROM #tag
//   WHERE file.name != this.file.name | [!]contains(file.name, "text")
function evaluateDataview(code) {
  const fromMatch = code.match(/^\s*FROM\s+(.+)$/m);
  if (!fromMatch) return null;
  const sources = fromMatch[1].split(/\s+OR\s+/i).map((part) => part.trim());
  const folders = sources.filter((part) => /^".*"$/.test(part)).map((part) => part.slice(1, -1));
  const tags = sources.filter((part) => part.startsWith("#")).map((part) => part.slice(1));
  if (!folders.length && !tags.length) return null;

  const conditions = [];
  const whereMatch = code.match(/^\s*WHERE\s+(.+)$/m);
  if (whereMatch) {
    for (const clause of whereMatch[1].split(/\s+AND\s+/i)) {
      const text = clause.trim();
      const contains = text.match(/^(!?)contains\(file\.name,\s*"([^"]*)"\)$/);
      if (/^file\.name\s*!=\s*this\.file\.name$/.test(text)) {
        conditions.push((page) => page !== renderContext.current);
      } else if (contains) {
        const negate = contains[1] === "!";
        conditions.push((page) => pageFileName(page).includes(contains[2]) !== negate);
      } else {
        return null;
      }
    }
  }

  return renderContext.pages
    .filter((page) => {
      const inFolder = folders.some((folder) => page.path.startsWith(`${folder}/`));
      const hasTag = tags.some((tag) => (page.tags || []).includes(tag));
      return inFolder || hasTag;
    })
    .filter((page) => conditions.every((condition) => condition(page)))
    .sort((a, b) => collator.compare(a.path, b.path));
}

function renderDataview(code) {
  const results = evaluateDataview(code);
  if (!results) {
    return `<details class="plugin-block"><summary>רשימת דפים</summary><pre><code>${escapeHtml(code)}</code></pre></details>`;
  }
  if (!results.length) return `<p class="dataview-empty">אין דפים מתאימים.</p>`;
  const items = results
    .map(
      (page) =>
        `<li><a href="#/page/${page.id}" data-page-link="${page.id}">${escapeHtml(page.title)}</a><small>${escapeHtml(page.unitName)}</small></li>`
    )
    .join("");
  return `<div class="dataview-result"><div class="dataview-caption">רשימה אוטומטית · ${results.length} דפים</div><ul>${items}</ul></div>`;
}

// ---------------------------------------------------------------------------
// Study tools: proofs, statements and flashcards
// ---------------------------------------------------------------------------

const STATEMENT_KINDS = ["משפט", "טענה", "למה", "הגדרה", "מסקנה", "אקסיומה"];
// A course may number more kinds (linear algebra numbers its notations, "סימון 3.3.1").
const statementKinds = () => [...STATEMENT_KINDS, ...(course?.extraStatementKinds || [])];
const statementLead = () => new RegExp(`^\\*\\*(${statementKinds().join("|")})\\s+(${NUMBER_SOURCE})`);
const FLASHCARD_LINE = /^\s*(?:[-*]\s+)?([^:\n][^\n]*?)::([^\n]+)$/;

const proofAnchor = (number) => `proof-${numberKey(number)}`;

// A paragraph or list item that opens with "**משפט 4.42**" gets an anchor,
// so the study tools can quote that statement.
function statementAttrs(text) {
  const lead = String(text).trim().match(statementLead());
  if (!lead) return "";
  const id = `stmt-${numberKey(lead[2])}`;
  if (renderContext.slugs.has(id)) return "";
  renderContext.slugs.add(id);
  return ` id="${id}" data-kind="${lead[1]}"`;
}

const stripTags = (html) => html.replace(/<[^>]+>/g, "").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

// Where each numbered theorem, definition or claim is stated: a heading that
// names it ("## יחידות הגבול (משפט 2.12)", "## ההגדרה (2.9)") or a paragraph
// that opens with it. Proof headings are skipped; unit notes only.
function buildStatements(pages) {
  const index = {};
  const kinds = statementKinds().join("|");
  const kindWord = new RegExp(`(?:^|[\\s(])ה?(${kinds})(?=[\\s(:,]|$)`);
  const named = new RegExp(`(${kinds})\\s+(${NUMBER_SOURCE})(?![\\d.–-])`, "g");
  const bare = new RegExp(`\\((${NUMBER_SOURCE})\\)`, "g");
  const stmtAnchor = new RegExp(` id="stmt-(${NUMBER_KEY_SOURCE})" data-kind="([^"]+)"`, "g");
  for (const page of pages) {
    if (!/^unit-/.test(page.groupId || "")) continue;
    const headings = page.html.matchAll(/<h([2-4]) id="([^"]+)">([\s\S]*?)<\/h\1>/g);
    for (const [, , anchor, inner] of headings) {
      const text = stripTags(inner);
      if (/הוכח/.test(text) || /\d\s*[–-]\s*\d/.test(text)) continue;
      const found = [...text.matchAll(named)].map((m) => [m[1], m[2]]);
      const kind = text.match(kindWord)?.[1];
      if (!found.length && kind) for (const m of text.matchAll(bare)) found.push([kind, m[1]]);
      for (const [k, number] of found) {
        if (!index[number]) index[number] = { number, kind: k, pageId: page.id, anchor, titleHtml: inner.replace(/<span class="badge[^>]*>[\s\S]*?<\/span>/g, "").trim() };
      }
    }
  }
  for (const page of pages) {
    if (!/^unit-/.test(page.groupId || "")) continue;
    for (const [, number, kind] of page.html.matchAll(stmtAnchor)) {
      const key = numberFromKey(number);
      if (!index[key]) index[key] = { number: key, kind, pageId: page.id, anchor: `stmt-${number}`, titleHtml: "" };
    }
  }
  if (!course.sortStatementsByNumber) return index;
  return Object.fromEntries(Object.entries(index).sort(([a], [b]) => compareNumbers(a, b)));
}

// The 35 theorems of the official exam list, from the table rows of the
// exam list note: number, kind, the statement in short, and the proof.
function buildExamTheorems(examPage, resolver, pages) {
  if (!examPage?.body) return [];
  const proofPage = new Map();
  const proofMark = new RegExp(`data-proof="(${NUMBER_SOURCE})"`, "g");
  const rowNumber = new RegExp(`^(${NUMBER_SOURCE})\\s*(\\([^)]*\\))?`);
  for (const page of pages) for (const [, number] of page.html.matchAll(proofMark)) proofPage.set(number, page.id);
  const rows = [];
  for (const line of examPage.body.split("\n")) {
    const cells = splitTableRow(line);
    const row = cells.length < 4 ? null : cells[0].match(rowNumber);
    if (!row) continue;
    const [, number, part = ""] = row;
    const target = cells[3].match(/\[\[([^\]|#]+)/)?.[1];
    const note = target ? resolver(target.trim()) : null;
    rows.push({
      number,
      count: Number.parseInt(cells[4], 10) || 0,
      part: part.trim(),
      kind: cells[1].trim(),
      statementHtml: renderInline(cells[2].trim(), resolver),
      noteId: note?.id || "",
      proofPageId: proofPage.get(number) || "",
      proofAnchor: proofPage.has(number) ? proofAnchor(number) : ""
    });
  }
  return rows;
}

// Flashcards: the vault's "question::answer" lines, with the unit of the
// heading they are under.
function hashText(text) {
  let hash = 0x811c9dc5;
  for (const char of text) {
    hash ^= char.codePointAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(36);
}

function collectFlashcards(page, body, resolver) {
  if (!page.tags?.includes("flashcards")) return [];
  const cards = [];
  let unit = "";
  let fence = false;
  for (const line of body.split("\n")) {
    if (/^```/.test(line)) fence = !fence;
    if (fence) continue;
    const heading = line.match(/^#{1,6}\s+(.+)$/);
    if (heading) unit = heading[1].match(new RegExp(`${course.unitWord}\\s*(\\d+)`))?.[1] || "";
    const card = line.match(FLASHCARD_LINE);
    if (!card) continue;
    const id = `fc-${hashText(card[1].trim())}`;
    cards.push({
      id: KEPT_CARD_IDS[id] || id,
      unit: unit ? `unit-${unit}` : "",
      frontHtml: renderInline(card[1].trim(), resolver),
      backHtml: renderInline(card[2].trim(), resolver),
      pageId: page.id
    });
  }
  return cards;
}

const DEMO_NAMES = new Set(["matrix-columns", "matrix-order", "basis-change", "direct-split", "solution-line", "kernel-image", "sup", "epsilon-n", "nested-intervals", "epsilon-delta", "bisection", "uniform", "secant", "mvt", "row-reduction", "solution-count", "vector-sum", "parametric-line", "reach-target", "rows-columns", "dependence", "basis-coordinates", "matrix-product", "inverse-steps", "linear-map", "zn-table", "complex-multiply", "complex-roots", "landing-target", "compose-maps", "cramer-areas", "residue-spiral", "unit-circle", "radian", "tangent", "compound", "e-slope", "inverse-mirror", "transform", "function-machine"]);

// A picture stands beside the plain text right before it: the paragraphs,
// lists, formulas and tables since the last heading or box. On a narrow
// screen it comes after them.
function placePicture(html, name) {
  const plain = /^\s*<(?:p|ul|ol|div class="(?:math-display|table-wrap))\b/;
  let start = html.length;
  while (start > 0 && plain.test(html[start - 1])) start -= 1;
  const text = html.splice(start).join("\n");
  html.push(text ? `<div class="picture-row"><div class="picture-text">${text}</div>${renderPicture(name)}</div>` : renderPicture(name));
}

function renderDemo(name) {
  if (!DEMO_NAMES.has(name)) throw new Error(`Unknown infi-demo "${name}"`);
  return `<figure class="demo" id="${uniqueSlug(`demo-${name}`)}" data-demo="${name}"><noscript><p>ההמחשה האינטראקטיבית דורשת JavaScript.</p></noscript></figure>`;
}

// A Desmos block from the vault is drawn natively on the notebook grid by
// assets/demos.js; the JSON travels in a data attribute.
function renderDesmos(code) {
  let spec;
  try {
    spec = JSON.parse(code);
  } catch {
    return PLUGIN_MARKER;
  }
  const list = spec?.expressions?.list;
  if (!Array.isArray(list) || !list.length) return PLUGIN_MARKER;
  const keep = { graph: { viewport: spec.graph?.viewport }, expressions: { list } };
  return `<figure class="demo" data-desmos="${escapeAttribute(JSON.stringify(keep))}"><noscript><p>הגרף דורש JavaScript.</p></noscript></figure>`;
}

function renderCodeBlock(lang, code) {
  if (lang === "mermaid") return `<div class="diagram-wrap"><pre class="mermaid">${escapeHtml(rtlMermaid(code))}</pre></div>`;
  if (lang === "dataview") return renderDataview(code);
  if (lang === "desmos-live") return renderDesmos(code);
  const safe = escapeHtml(code);
  if (pluginLabels[lang]) {
    // TikZ / Desmos / Mathematica only render inside Obsidian. On the site the
    // block is dropped; a section left empty by this is removed in sectionize().
    return PLUGIN_MARKER;
  }
  return `<pre><code class="language-${escapeAttribute(lang)}">${safe}</code></pre>`;
}

function makeResolver(pages, aliases) {
  return (target) => {
    const clean = normalizeKey(target.split("#")[0]);
    if (aliases.has(clean)) return pages.get(aliases.get(clean));
    const last = clean.split("/").pop();
    if (aliases.has(last)) return pages.get(aliases.get(last));
    return null;
  };
}

function collectPages() {
  const files = walk(vaultDir)
    .filter(shouldPublish)
    .sort((a, b) => collator.compare(path.relative(vaultDir, a), path.relative(vaultDir, b)));

  return files.map((filePath) => {
    const raw = fs.readFileSync(filePath, "utf8");
    const { meta, body } = parseFrontmatter(raw);
    const rel = toPosix(path.relative(vaultDir, filePath));
    const title = extractTitle(body, filePath);
    const info = unitInfo(rel);
    const aliases = Array.isArray(meta.aliases) ? meta.aliases : [];
    const tags = Array.isArray(meta.tags) ? meta.tags : [];
    return {
      id: `p-${hashId(rel)}`,
      sourcePath: filePath,
      path: rel,
      title,
      aliases,
      tags,
      body,
      headings: extractHeadings(body),
      rawLinks: extractLinks(body),
      wordCount: wordCount(body),
      searchText: stripMarkdown(body).slice(0, 6000),
      ...info
    };
  });
}

function buildAliases(pages) {
  const aliases = new Map();
  for (const page of pages) {
    const keys = [
      page.title,
      path.basename(page.path, ".md"),
      page.path.replace(/\.md$/i, ""),
      ...page.aliases
    ];
    for (const key of keys) {
      const normalized = normalizeKey(key);
      if (normalized && !aliases.has(normalized)) aliases.set(normalized, page.id);
    }
  }
  return aliases;
}

function buildUnits(pages) {
  const units = new Map();
  for (const page of pages) {
    if (!units.has(page.unitId)) {
      units.set(page.unitId, {
        id: page.unitId,
        name: page.unitName,
        volume: page.unitVolume || "",
        order: page.unitOrder,
        count: 0
      });
    }
    units.get(page.unitId).count += 1;
  }
  return Array.from(units.values()).sort((a, b) => a.order - b.order || collator.compare(a.name, b.name));
}

function copyDirectory(source, target, skip = () => false) {
  if (!fs.existsSync(source)) return;
  fs.mkdirSync(target, { recursive: true });
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    const sourcePath = path.join(source, entry.name);
    const targetPath = path.join(target, entry.name);
    const rel = toPosix(path.relative(source, sourcePath));
    if (skip(rel, entry)) continue;
    if (entry.isDirectory()) {
      copyDirectory(sourcePath, targetPath, (childRel, childEntry) => skip(toPosix(path.join(rel, childRel)), childEntry));
    } else if (entry.isFile()) {
      fs.copyFileSync(sourcePath, targetPath);
    }
  }
}

function copyStaticApp() {
  if (!fs.existsSync(webAppDir)) {
    throw new Error(`Web app source not found: ${webAppDir}`);
  }
  // Generated per course: never carry another course's content or scans along.
  copyDirectory(webAppDir, outDir, (rel) => rel === "landing.html" || rel === "icons" || /^assets\/(?:content\.js$|figures(?:\/|$)|exams(?:\/|$))/.test(rel));
}

function writeFavicon(directory, favicon = SITE.favicon) {
  fs.copyFileSync(path.join(webAppDir, "icons", favicon), path.join(directory, "assets", "favicon.svg"));
}

// web-app/index.html is a template; each course fills in its own identity.
function renderIndexHtml() {
  const tokens = {
    SITE_TITLE: `${course.siteName} · ${course.fullName}`,
    SITE_DESCRIPTION: course.description,
    SITE_NAME: course.siteName,
    SITE_TAGLINE: course.tagline,
    BRAND_MARK: course.brandMark,
    THE_UNITS: course.words.theUnits,
    THE_UNITS_AND_NOTES: `${course.words.units} ודפים`,
    FOOTER_NOTICE: course.footerNotice
  };
  const scripts = course.scripts.map((name) => `"./assets/${name}", `).join("");
  return fs
    .readFileSync(path.join(webAppDir, "index.html"), "utf8")
    .replace("{{COURSE_SCRIPTS}}", scripts)
    .replace(/\{\{([A-Z_]+)\}\}/g, (_, name) => tokens[name])
    .replace("./assets/content.js", "./assets/content-lite.js")
    // Each file's address carries its version, so after a deploy a browser
    // never pairs a cached script with newer data.
    .replace(/"\.\/assets\/([\w-]+\.(?:js|css))"/g, (_, file) => {
      const source = fs.readFileSync(path.join(outDir, "assets", file), "utf8").replace(/"generatedAt":"[^"]*"/, "");
      return `"./assets/${file}?v=${hashId(source)}"`;
    });
}

function writeRootIndex(html) {
  const withBase = html.includes("<base ")
    ? html
    : html.replace("<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\" />", "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\" />\n    <base href=\"./docs/\" />");
  fs.writeFileSync(path.join(root, "index.html"), withBase, "utf8");
}

function writeGeneratedContent(payload) {
  // Keep the exam index available immediately; load the much larger worked
  // solutions only when a reader opens a question or the MC trainer.
  const studies = payload.exams.map((exam) => {
    const solutions = Object.fromEntries(exam.questions.filter((q) => q.study).map((q) => [q.q, q.study]));
    const script = `window.EXAM_STUDIES = window.EXAM_STUDIES || {}; window.EXAM_STUDIES[${JSON.stringify(exam.n)}] = ${JSON.stringify(solutions)};\n`;
    return { n: exam.n, script, version: hashId(script) };
  });
  const leanPayload = { ...payload, exams: payload.exams.map((exam, i) => ({
    ...exam,
    studyVersion: studies[i].version,
    questions: exam.questions.map((q) => q.study ? { ...q, study: { available: true } } : q)
  })) };
  // What the app asks about a page before its HTML has arrived.
  leanPayload.pages = payload.pages.map((page) => ({
    ...page,
    demos: [...new Set(Array.from(page.html.matchAll(/data-demo="([^"]+)"/g), (match) => match[1]))],
    hasMc: page.html.includes("data-mc-answer"),
    questionCount: (page.html.match(/<h[23][^>]*>\s*(?:<[^>]+>\s*)*שאלה/g) || []).length
  }));
  // The site itself starts from the small index: a page's HTML and the search
  // text are files of their own, loaded when they are needed. content-fast.js
  // stays for browsers that still hold an index.html from before the split.
  const searchScript = `window.COURSE_SEARCH = ${JSON.stringify(Object.fromEntries(payload.pages.map((page) => [page.id, page.searchText])))};\n`;
  const pageScripts = payload.pages.map((page) => [page.id, `(window.COURSE_PAGES = window.COURSE_PAGES || {})[${JSON.stringify(page.id)}] = ${JSON.stringify(page.html)};\n`]);
  const pageVersions = new Map(pageScripts.map(([id, script]) => [id, hashId(script)]));
  const litePayload = {
    ...leanPayload,
    searchVersion: hashId(searchScript),
    pages: leanPayload.pages.map(({ html, searchText, ...page }) => ({ ...page, htmlVersion: pageVersions.get(page.id) }))
  };
  for (const assetDir of generatedAssetDirs) {
    const pagesDir = path.join(assetDir, "pages");
    fs.mkdirSync(pagesDir, { recursive: true });
    for (const [id, script] of pageScripts) fs.writeFileSync(path.join(pagesDir, `${id}.js`), script, "utf8");
    fs.writeFileSync(path.join(assetDir, "search.js"), searchScript, "utf8");
    fs.writeFileSync(path.join(assetDir, "content-lite.js"), `window.COURSE_DATA = ${JSON.stringify(litePayload)};\n`, "utf8");
    fs.writeFileSync(path.join(assetDir, "content.js"), `window.COURSE_DATA = ${JSON.stringify(payload)};\n`, "utf8");
    fs.writeFileSync(path.join(assetDir, "content-fast.js"), `window.COURSE_DATA = ${JSON.stringify(leanPayload)};\n`, "utf8");
    const studyDir = path.join(assetDir, "exam-studies");
    fs.mkdirSync(studyDir, { recursive: true });
    for (const study of studies) fs.writeFileSync(path.join(studyDir, `${study.n}.js`), study.script, "utf8");
  }
}

// Past exams: exams/exams.json (tags typed from the scans) and the page
// scans, pNNN.jpg by page of the exam booklet, copied next to the figures.
// An exam lists its pages in reading order; a few photographed exams were
// bound out of order.
function loadExams(resolver) {
  if (!course.examsDir) return [];
  const file = path.join(path.resolve(root, course.examsDir), "exams.json");
  if (!fs.existsSync(file)) return [];
  const exams = JSON.parse(fs.readFileSync(file, "utf8"));
  for (const exam of exams) {
    exam.images = exam.pages.map((page) => `assets/exams/p${String(page).padStart(3, "0")}.jpg`);
  }
  const solutionsDir = path.join(path.dirname(file), "solutions");
  if (fs.existsSync(solutionsDir)) {
    for (const name of fs.readdirSync(solutionsDir).sort(collator.compare)) {
      if (!name.endsWith(".md") || name === "README.md") continue;
      const exam = exams.find((item) => String(item.n) === name.slice(0, -3));
      if (!exam) throw new Error(`Exam solutions ${name}: unknown exam ${name.slice(0, -3)}`);
      const studies = parseExamSolutions(fs.readFileSync(path.join(solutionsDir, name), "utf8"), exam, { file: name, resolver });
      for (const q of exam.questions) if (studies[q.q]) q.study = studies[q.q];
    }
  }
  return exams;
}

// Solution files share the notes' Markdown, math and typed-callout renderer.
// Keep the source step boundaries: a step includes its formulas and its why.
export function parseExamSolutions(raw, exam, { file = `${exam.n}.md`, resolver = () => null } = {}) {
  const fail = (message) => { throw new Error(`Exam solutions ${file}: ${message}`); };
  const { meta, body } = parseFrontmatter(raw.replace(/\r\n/g, "\n"));
  if (meta.exam && String(meta.exam) !== String(exam.n)) fail(`exam metadata ${meta.exam} does not match exam ${exam.n}`);
  // One exam file is one page of ids, like a note: a demo repeated in several
  // parts gets demo-epsilon-n, demo-epsilon-n-2, ...
  renderContext.slugs = new Set();
  const studies = {};
  let study = null;
  let part = null;
  const newPart = (label) => ({ label, simple: "", graphs: [], hints: [], plan: "", solution: "", steps: [], mistakes: "" });
  const lines = body.split("\n");
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const heading = /^## שאלה (\d+)\s*$/.exec(line);
    if (heading) {
      const q = Number(heading[1]);
      if (!exam.questions.some((item) => item.q === q)) fail(`question ${q} is not in exams.json`);
      if (studies[q]) fail(`duplicate question ${q}`);
      study = studies[q] = { question: "", parts: [], similar: "", mc: null };
      part = null;
      continue;
    }
    if (!line.trim()) continue;
    if (!study) fail("expected ## שאלה N before content");
    const label = /^### סעיף (.+?)\s*$/.exec(line);
    if (label) {
      if (study.parts.some((item) => item.label === label[1])) fail(`duplicate part ${label[1]}`);
      part = newPart(label[1]);
      study.parts.push(part);
      continue;
    }
    if (line.startsWith("<!-- mc:")) {
      const mc = /^<!-- mc:\s*(.*?)\s*-->$/.exec(line)?.[1];
      if (!mc || study.mc) fail("malformed or duplicate mc comment");
      if (/^answer=[א-ת]$/.test(mc)) study.mc = { answer: mc.slice(7) };
      else {
        const values = mc.split(/\s+/);
        if (!values.every((value) => /^\d+=(true|false)$/.test(value))) fail(`malformed mc comment: ${mc}`);
        study.mc = {};
        for (const value of values) {
          const [key, truth] = value.split("=");
          if (key in study.mc) fail(`duplicate mc statement ${key}`);
          study.mc[key] = truth === "true";
        }
      }
      continue;
    }
    if (/^\*\*שאלות דומות\*\*/.test(line)) {
      study.similar += renderMarkdown(line, resolver);
      continue;
    }
    if (!/^>\s*\[!/.test(line)) fail(`unexpected content: ${line.slice(0, 80)}`);
    const quote = [line.replace(/^>\s?/, "")];
    while (i + 1 < lines.length && /^>/.test(lines[i + 1]) && !/^>\s*\[!/.test(lines[i + 1])) {
      quote.push(lines[++i].replace(/^>\s?/, ""));
    }
    const head = /^\[!(\w+)\][+-]?\s*(.*)$/.exec(quote[0]);
    const type = head?.[1];
    if (!["question", "simple", "graph", "hint", "plan", "solution", "mistake"].includes(type)) fail(`unknown solution box: ${quote[0]}`);
    if (!quote.slice(1).join("\n").trim()) fail(`empty ${type} box`);
    // The everyday explanation can fold, but always starts open for every part.
    // Hints and solutions use the study controls instead of a second disclosure.
    const fold = type === "simple" ? "+" : type === "graph" ? "-" : "";
    const html = renderTypedCallout([`[!${type}]${fold} ${head[2]}`, ...quote.slice(1)], resolver);
    if (type === "question") {
      if (study.question) fail("duplicate question box");
      study.question = html;
      // A lettered question lists its options as **א.**, **ב.**, ...; most have
      // five, some have up to seven.
      const letters = quote.join("\n").match(/\*\*([א-ת])\.\*\*/g);
      if (letters) study.options = [...new Set(letters.map((item) => item[2]))];
      continue;
    }
    if (!part) {
      part = newPart("");
      study.parts.push(part);
    }
    if (type === "graph") {
      if (!/data-(?:desmos|demo)=/.test(html)) fail("graph box needs a desmos-live block or an infi-demo marker");
      part.graphs.push({ title: head[2] || calloutTypes.graph, html });
    } else if (type === "hint") part.hints.push({ title: head[2] || "רמז", html });
    else {
      const key = type === "mistake" ? "mistakes" : type;
      if (part[key]) fail(`duplicate ${type} box`);
      part[key] = html;
      if (type === "solution") {
        const source = quote.slice(1).join("\n").trim();
        const starts = [...source.matchAll(/^\*\*(?:שלב(?:\s|\*\*)|טענה\s+\d)/gm)].map((match) => match.index);
        if (starts.length) starts[0] = 0;
        else starts.push(0);
        part.steps = starts.map((start, index) => renderMarkdown(source.slice(start, starts[index + 1]).trim(), resolver));
      }
    }
  }
  if (!Object.keys(studies).length) fail("no questions found");
  for (const [q, item] of Object.entries(studies)) {
    if (!item.question) fail(`question ${q}: missing question box`);
    if (item.mc?.answer && item.options && !item.options.includes(item.mc.answer)) fail(`question ${q}: answer ${item.mc.answer} is not one of its options`);
    if (!item.parts.length || item.parts.some((section) => !section.solution)) fail(`question ${q}: missing solution box`);
    for (const section of item.parts) {
      if (!section.simple) fail(`question ${q}${section.label ? `, part ${section.label}` : ""}: missing simple box (במילים פשוטות)`);
    }
  }
  return studies;
}

function copyExams() {
  if (!course.examsDir) return;
  const examsDir = path.resolve(root, course.examsDir);
  if (!fs.existsSync(examsDir)) return;
  for (const assetDir of generatedAssetDirs) {
    const out = path.join(assetDir, "exams");
    fs.rmSync(out, { recursive: true, force: true });
    fs.mkdirSync(out, { recursive: true });
    for (const entry of fs.readdirSync(examsDir, { withFileTypes: true })) {
      if (entry.isFile() && entry.name.endsWith(".jpg")) fs.copyFileSync(path.join(examsDir, entry.name), path.join(out, entry.name));
    }
  }
}

function copyFigures() {
  if (!course.figuresDir) return;
  const figuresDir = path.resolve(root, course.figuresDir);
  if (!fs.existsSync(figuresDir)) return;
  for (const assetDir of generatedAssetDirs) {
    const outputFiguresDir = path.join(assetDir, "figures");
    fs.mkdirSync(outputFiguresDir, { recursive: true });
    for (const entry of fs.readdirSync(figuresDir, { withFileTypes: true })) {
      if (!entry.isFile()) continue;
      fs.copyFileSync(path.join(figuresDir, entry.name), path.join(outputFiguresDir, entry.name));
    }
  }
}

// ---------------------------------------------------------------------------
// Navigation: titles, groups, study order
// ---------------------------------------------------------------------------

const leadingSymbols = /^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u;

// Short, TeX-free title for menus, cards and search results.
function navTitleFor(page) {
  let title = page.title.replace(leadingSymbols, "");
  if (/\$/.test(title)) title = path.basename(page.path, ".md");
  if (/מפת הקורס/.test(title)) return "מפת הקורס";
  return title
    .replace(/\s+\(עדכון[^)]*\)\s*$/, "")
    .replace(course.titleSuffix, "")
    .trim();
}

const startOrder = () => [
  course.theoremListTitle,
  "מסקנות משאלות הספר",
  "שיטות המרצה",
  "מפת הקורס",
  "תיקונים לספרי הקורס",
  "תבניות הוכחה",
  "מפת תלות משפטים",
  "אינדקס דוגמאות נגד",
  "כרטיסי חזרה",
  "מפת מוח",
  "כספת העל",
  "מקורות וחומרי גלם",
  "גרפים והמחשות"
].filter(Boolean);

function rankBy(list, title) {
  const index = list.findIndex((key) => title.includes(key));
  return index < 0 ? list.length : index;
}

// The study order of a unit is the numbered "ציר לימוד" list in its gateway.
function studyOrder(gateway, resolver) {
  if (!gateway?.body) return [];
  const match = gateway.body.match(/^##\s+ציר לימוד\s*\n([\s\S]*?)(?=^##\s|(?![\s\S]))/m);
  if (!match) return [];
  return Array.from(match[1].matchAll(/\[\[([^\]|#]+)/g))
    .map((m) => resolver(m[1])?.id)
    .filter(Boolean);
}

// With course.navLayout, the pages outside the units go where the layout says:
// a listed page to its group, a hidden one to the last group (out of the menu),
// any other hub page to the last group, and a practice page that no group
// lists stays with the practice pages.
function layoutGroupId(page, layout) {
  if (/^unit-/.test(page.unitId)) return page.unitId;
  const listed = layout.groups.find((group) => group.pages.some((key) => page.title.includes(key)));
  if (listed) return listed.id;
  if (page.unitId === "practice") return "practice";
  return layout.groups.at(-1).id;
}

function isHiddenByLayout(page, layout) {
  return Boolean(layout?.hidden?.some((key) => page.title.includes(key)));
}

function buildNavGroups(pages, resolver) {
  const layout = course.navLayout;
  const byUnit = new Map();
  for (const page of pages) {
    const groupId = layout ? layoutGroupId(page, layout) : page.unitId === "center" || page.unitId === "overview" ? "start" : page.unitId;
    page.groupId = groupId;
    if (!byUnit.has(groupId)) byUnit.set(groupId, []);
    byUnit.get(groupId).push(page);
  }

  // A laid-out group lists its pages in the layout's order, hidden pages last.
  // It has no gateway note, so its pages lead back to its own list (#/group/<id>).
  const laidOut = (spec) => {
    const list = (byUnit.get(spec.id) || []).sort(
      (a, b) =>
        Number(isHiddenByLayout(a, layout)) - Number(isHiddenByLayout(b, layout)) ||
        rankBy(spec.pages, a.title) - rankBy(spec.pages, b.title) ||
        collator.compare(a.title, b.title)
    );
    const hiddenIds = list.filter((page) => isHiddenByLayout(page, layout)).map((page) => page.id);
    return { id: spec.id, title: spec.title, subtitle: spec.subtitle || "", landing: true, pageIds: list.map((p) => p.id), ...(hiddenIds.length ? { hiddenIds } : {}) };
  };

  const groups = [];
  if (layout) groups.push(laidOut(layout.groups[0]));
  else {
    const start = (byUnit.get("start") || []).sort(
      (a, b) => rankBy(startOrder(), a.title) - rankBy(startOrder(), b.title) || collator.compare(a.title, b.title)
    );
    groups.push({ id: "start", title: "מרכז הלימוד", subtitle: "מפות, רשימות וכלי חזרה", pageIds: start.map((p) => p.id) });
  }

  const unitIds = Array.from(byUnit.keys())
    .filter((id) => /^unit-\d+$/.test(id))
    .sort((a, b) => Number(a.slice(5)) - Number(b.slice(5)));
  for (const id of unitIds) {
    const list = byUnit.get(id);
    if (!list) continue;
    const gateway = list.find((page) => /^שער /.test(page.title));
    const ordered = [];
    if (gateway) ordered.push(gateway.id);
    for (const pid of studyOrder(gateway, resolver)) {
      if (list.some((page) => page.id === pid) && !ordered.includes(pid)) ordered.push(pid);
    }
    for (const page of list.sort((a, b) => collator.compare(a.title, b.title))) {
      if (!ordered.includes(page.id)) ordered.push(page.id);
    }
    const sample = list[0];
    const number = id.startsWith("unit-") ? Number(id.slice(5)) : null;
    groups.push({
      id,
      number,
      title: `${course.unitWord} ${number}`,
      subtitle: course.unitTitles[number],
      volume: sample.unitVolume || "",
      gatewayId: gateway?.id || ordered[0],
      pageIds: ordered
    });
  }

  const practice = byUnit.get("practice");
  if (practice?.length) {
    const gateway = practice.find((page) => /^שער /.test(page.title));
    const ordered = [];
    if (gateway) ordered.push(gateway.id);
    for (const pid of studyOrder(gateway, resolver)) {
      if (practice.some((page) => page.id === pid) && !ordered.includes(pid)) ordered.push(pid);
    }
    for (const page of practice.sort((x, y) => collator.compare(x.title, y.title))) {
      if (!ordered.includes(page.id)) ordered.push(page.id);
    }
    groups.push({
      id: "practice",
      title: course.practiceTitle || course.practiceDir,
      subtitle: course.practiceSubtitle || "",
      gatewayId: gateway?.id || ordered[0],
      pageIds: ordered
    });
  }

  if (layout) for (const spec of layout.groups.slice(1)) groups.push(laidOut(spec));

  return groups;
}

// Previous / next follow the study order: inside the learning hub, and across
// units 1 → 8 as one continuous course.
function linkSequence(groups, pagesById) {
  // Pages kept out of the menu are not in any sequence.
  const listed = (g) => g.pageIds.filter((id) => !g.hiddenIds?.includes(id));
  const courseIds = groups.filter((g) => g.number).flatMap(listed);
  const sequences = [courseIds, ...groups.filter((g) => !g.number).map(listed)];
  for (const sequence of sequences) {
    sequence.forEach((id, index) => {
      const page = pagesById.get(id);
      page.prevId = sequence[index - 1] || "";
      page.nextId = sequence[index + 1] || "";
    });
  }
}

function firstParagraph(html) {
  // Callouts and figures (demos, graphs and their <noscript> text) are not the summary.
  const withoutCallouts = html.replace(/<blockquote[\s\S]*?<\/blockquote>/g, "").replace(/<figure[\s\S]*?<\/figure>/g, "");
  const match = withoutCallouts.match(/<p>([\s\S]*?)<\/p>/);
  return match ? match[1].replace(/<a [^>]*>([\s\S]*?)<\/a>/g, "$1") : "";
}

// Where a long page's parts start (features.parts), or null to keep it whole.
// Topic sheets and exam-prep pages start a part at each h2; notes are packed by
// height. The theorem list and pages tagged no-parts stay whole.
function planParts(page) {
  if (!course.features.parts || (course.partsOnly && !course.partsOnly.test(page.title))) return null;
  const tags = page.tags || [];
  if (tags.includes("no-parts")) return null;
  if (course.theoremListTitle && page.title.includes(course.theoremListTitle)) return null;
  const mode = page.groupId === "practice" || (course.navLayout && page.groupId === "start") ? "topics" : "notes";
  return groupParts(pageBlocks(page.html), { mode });
}

function findByTitle(pages, includes) {
  return pages.find((page) => includes.some((value) => page.title.includes(value)))?.id || "";
}

// What the client needs to know about the course (no build paths or RegExps).
function publicCourseInfo() {
  const { id, siteName, fullName, courseCode, tagline, unitWord, words, storagePrefix, theoremListTitle, theoremListLabel, demosLead, theoremBand, sources, examUseNote, searchExample, features, examDate, pageBlurbs } = course;
  // Keys a course does not set stay out, so a course's payload does not change when another course gains a setting.
  const optional = Object.fromEntries(Object.entries({ examDate, pageBlurbs }).filter(([, value]) => value !== undefined));
  return { id, siteName, fullName, courseCode, tagline, unitWord, words, storagePrefix, theoremListTitle, theoremListLabel, demosLead, theoremBand, sources, examUseNote, searchExample, features, ...optional };
}

export function buildCourse(nextCourse) {
  course = nextCourse;
  vaultDir = path.resolve(root, course.vaultDir);
  outDir = path.resolve(root, course.outDir);
  generatedAssetDirs = [path.join(outDir, "assets")];
  Object.assign(renderContext, { pages: [], current: null, slugs: new Set(), openedSimple: false });

  if (!fs.existsSync(vaultDir)) {
    throw new Error(`Vault not found: ${vaultDir}`);
  }

  // A course's folder is entirely generated, so it starts clean.
  fs.rmSync(outDir, { recursive: true, force: true });
  copyStaticApp();
  writeFavicon(outDir, course.favicon);

  const pages = collectPages();
  const aliases = buildAliases(pages);
  const resolver = makeResolver(new Map(pages.map((page) => [page.id, page])), aliases);

  for (const page of pages) {
    page.links = Array.from(new Set(page.rawLinks.map((target) => resolver(target)?.id).filter(Boolean)));
  }

  const units = buildUnits(pages);
  const backlinks = new Map(pages.map((page) => [page.id, []]));
  for (const page of pages) {
    for (const target of page.links) backlinks.get(target)?.push(page.id);
  }

  const pagesById = new Map(pages.map((page) => [page.id, page]));
  const navGroups = buildNavGroups(pages, resolver);
  linkSequence(navGroups, pagesById);

  const examList = course.theoremListTitle && pages.find((page) => page.title.includes(course.theoremListTitle));
  // Only unit notes count: the exam list also links to hub pages in its footer.
  const examLinked = new Set(
    (examList ? examList.links : []).filter((id) => /^unit-/.test(pagesById.get(id)?.groupId || ""))
  );

  renderContext.pages = pages;
  const partsReport = [];
  const examBody = examList?.body || "";
  const flashcards = [];
  for (const page of pages) {
    page.backlinks = Array.from(new Set(backlinks.get(page.id) || []));
    renderContext.current = page;
    renderContext.slugs = new Set();
    renderContext.openedSimple = false;

    // The note's own "# title" becomes the page header, not a second h1.
    const h1 = page.body.match(/^\s*#\s+(.+)\s*$/m);
    let body = page.body;
    if (h1 && body.trimStart().startsWith("# ")) body = body.replace(h1[0], "");
    page.titleHtml = renderInline((h1 ? h1[1] : page.title).replace(leadingSymbols, ""), resolver);
    page.navTitle = navTitleFor(page);
    page.html = sectionize(renderMarkdown(body, resolver));
    flashcards.push(...collectFlashcards(page, body, resolver));
    page.summaryHtml = firstParagraph(page.html);
    // Study time, not reading time: a page of proofs and exercises goes at
    // about 60 words a minute. Rounded to 5 so it does not look exact.
    page.readMinutes = Math.max(5, Math.round(page.wordCount / 60 / 5) * 5);
    page.hasExamTheorem = examLinked.has(page.id);
    const parts = planParts(page);
    if (parts) {
      page.parts = parts.map((part) => part.id);
      partsReport.push({ page, parts });
    }
    delete page.body;
    delete page.rawLinks;
    delete page.sourcePath;
    delete page.unitOrder;
    delete page.headings;
  }

  const statements = buildStatements(pages);
  // The official list comes first; theorems under "## הופיעו במבחנים…" were
  // asked in past exams but are not on the current list.
  const [officialBody, pastBody = ""] = examBody.split(/^##\s+הופיעו במבחנים.*$/m);
  const examTheorems = buildExamTheorems({ body: officialBody }, resolver, pages);
  const pastTheorems = buildExamTheorems({ body: pastBody }, resolver, pages);
  const exams = loadExams(resolver);
  for (const row of [...examTheorems, ...pastTheorems]) {
    row.exams = exams.flatMap((exam) =>
      exam.questions.filter((q) => (q.prove || []).includes(row.number)).map((q) => ({ exam: exam.n, q: q.q }))
    );
  }
  const missingProofs = examTheorems.filter((row) => !row.proofPageId).map((row) => row.number);
  if (missingProofs.length) console.warn(`Exam theorems without a marked proof: ${missingProofs.join(", ")}`);

  const edges = pages.flatMap((page) => page.links.map((target) => ({ source: page.id, target })));
  const graph = {
    nodes: pages.map((page) => ({
      id: page.id,
      title: page.navTitle,
      unitId: page.unitId,
      groupId: page.groupId,
      degree: page.links.length + page.backlinks.length
    })),
    edges
  };

  const archive = course.archiveDir ? JSON.parse(fs.readFileSync(path.join(root, course.archiveDir, "questions.json"), "utf8")) : null;
  const payload = {
    archiveSummary: archive?.summary || null,
    // How many archive questions touch each unit, so a gateway can say where
    // the exams put their weight.
    archiveUnits: (archive?.units || []).map((unit) => ({ number: unit.number, questions: unit.question_count, exams: unit.exam_count })),
    generatedAt: new Date().toISOString(),
    notice: course.notice,
    course: publicCourseInfo(),
    homeHref: `${toPosix(path.relative(outDir, docsDir))}/`,
    homePageId: findByTitle(pages, ["כספת העל", "Central Note"]) || pages[0]?.id,
    mapPageId: findByTitle(pages, ["מפת הקורס"]),
    dependencyPageId: findByTitle(pages, ["מפת תלות"]),
    proofPageId: findByTitle(pages, ["תבניות הוכחה"]),
    examListPageId: examList?.id || "",
    counterPageId: findByTitle(pages, ["דוגמאות נגד"]),
    units,
    navGroups,
    stats: {
      formulaCount: pages.reduce((sum, page) => sum + (page.searchText.match(/\$/g)?.length || 0), 0)
    },
    graph,
    statements,
    examTheorems,
    pastTheorems,
    exams,
    flashcards,
    pages
  };

  writeGeneratedContent(payload);
  fs.writeFileSync(path.join(outDir, "index.html"), renderIndexHtml(), "utf8");
  copyFigures();
  copyExams();
  if (course.archiveDir) {
    const source = path.join(root, course.archiveDir);
    const output = path.join(outDir, "assets", "archive");
    fs.mkdirSync(output, { recursive: true });
    fs.copyFileSync(path.join(source, "questions.json"), path.join(output, "questions.json"));
    fs.cpSync(path.join(source, "images"), path.join(output, "images"), { recursive: true });
  }
  console.log(`Built ${course.id}: ${pages.length} pages, ${edges.length} graph edges -> ${path.relative(root, outDir)}`);
  if (course.features.parts) {
    console.log(`  ${partsReport.length} long pages shown in parts${process.env.PARTS_REPORT ? "" : " (PARTS_REPORT=1 lists them)"}`);
    if (process.env.PARTS_REPORT) {
      const screens = (height) => (height / PHONE_SCREEN).toFixed(1);
      for (const { page, parts } of partsReport) {
        console.log(`  ${page.navTitle}: ${parts.length} parts`);
        parts.forEach((part, i) => console.log(`    ${i + 1}. ${screens(part.height)} screens  ${part.title || "(start)"}`));
      }
    }
  }
  return payload;
}

// ---------------------------------------------------------------------------
// The home page: one card per course
// ---------------------------------------------------------------------------

function courseStats(item, payload) {
  const units = payload.navGroups.filter((group) => group.number).length;
  const theorems = payload.examTheorems.length;
  const exams = payload.exams.length;
  return [
    units === 1 ? item.words.oneUnit : `${units} ${item.words.units}`,
    `${payload.pages.length} דפים`,
    theorems ? `${theorems} ${item.words.theorems}` : "",
    payload.archiveSummary ? `${payload.archiveSummary.exams} מבחנים ו-${payload.archiveSummary.assignments} מטלות` : item.features.exams && exams ? `${exams} מבחני עבר` : ""
  ].filter(Boolean);
}

const hrefFromHome = (item) => `${toPosix(path.relative(docsDir, path.resolve(root, item.outDir)))}/`;

export function renderCourseCards(results) {
  return results
    .map(({ course: item, payload }) => {
      const href = hrefFromHome(item);
      const stats = courseStats(item, payload).map((stat) => `<span class="course-card-stat">${escapeHtml(stat)}</span>`).join(" · ");
      return `        <li>
          <a class="course-card" href="${href}" style="--cover:${item.coverColor}">
            <span class="course-cover-spine" aria-hidden="true"><i></i><span class="course-cover-mark" aria-hidden="true">${escapeHtml(item.brandMark)}</span><i></i></span>
            <div class="course-label">
              <h3>${escapeHtml(item.fullName)}</h3>
              <p>${escapeHtml(item.summary)}</p>
              <span class="course-card-stats">קורס ${escapeHtml(item.courseCode)}<span class="course-card-counts"> · ${stats}</span></span>
              <span class="course-card-go">לכניסה לקורס <span aria-hidden="true">←</span></span>
            </div>
          </a>
          <a class="course-resume" href="${href}" data-resume="${item.storagePrefix}" hidden>להמשיך מהמקום שעצרתם <span aria-hidden="true">←</span></a>
        </li>`;
    })
    .join("\n");
}

function writeHomePage(results) {
  const legacy = results.find(({ course: item }) => item.legacyRoot)?.course;
  const tokens = {
    SITE_NAME: SITE.name,
    SITE_MARK: SITE.mark,
    SITE_TAGLINE: SITE.tagline,
    SITE_INTRO: SITE.intro,
    SITE_DESCRIPTION: SITE.description,
    FOOTER_NOTICE: SITE.footerNotice,
    LEGACY_HREF: legacy ? hrefFromHome(legacy) : "",
    COURSE_CARDS: renderCourseCards(results)
  };
  const html = fs
    .readFileSync(path.join(webAppDir, "landing.html"), "utf8")
    .replace(/\{\{([A-Z_]+)\}\}/g, (_, name) => tokens[name]);
  fs.mkdirSync(path.join(docsDir, "assets"), { recursive: true });
  fs.copyFileSync(path.join(webAppDir, "assets", "site.css"), path.join(docsDir, "assets", "site.css"));
  writeFavicon(docsDir);
  fs.writeFileSync(path.join(docsDir, "index.html"), html, "utf8");
  fs.writeFileSync(path.join(docsDir, ".nojekyll"), "", "utf8");
  writeRootIndex(html);
}

export function buildSite(courses = COURSES) {
  for (const item of courses) {
    if (!fs.existsSync(path.resolve(root, item.vaultDir))) throw new Error(`Vault not found: ${item.vaultDir}`);
  }
  // Everything under docs/ is generated, so a course that moves leaves nothing behind.
  fs.rmSync(docsDir, { recursive: true, force: true });
  writeHomePage(courses.map((item) => ({ course: item, payload: buildCourse(item) })));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) buildSite();
