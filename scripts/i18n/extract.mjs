// One-off codemod: moves hard-coded UI text into messages/en.json and
// replaces it with t("…") calls. Usage: node scripts/i18n/extract.mjs [--write] files…
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const WRITE = process.argv.includes("--write");
const EXPR = process.argv.includes("--expr");
const UI_TEXT = (s) => /^[A-Z][a-z']*(\s|$|[,.!?:])/.test(s) && /[a-z]/.test(s) && !/[{}<>=\\/]|^[A-Z][a-z]+[A-Z]/.test(s) && !/^(GET|POST|PUT|DELETE)$/.test(s);
const UI_PROPS = new Set(["title", "label", "description", "placeholder", "header", "message", "emptyText", "heading", "subtitle", "text", "tooltip"]);
function exprCandidate(node) {
  if (!UI_TEXT(node.text)) return false;
  let child = node, p = node.parent;
  while (p && (ts.isParenthesizedExpression(p) || ts.isConditionalExpression(p) && child !== p.condition || ts.isBinaryExpression(p) && [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(p.operatorToken.kind) && child === p.right)) { child = p; p = p.parent; }
  if (!p || child === node && !ts.isPropertyAssignment(p) && !ts.isJsxExpression(p) && !ts.isVariableDeclaration(p) && !ts.isReturnStatement(p)) {
    if (!(p && (ts.isPropertyAssignment(p) || ts.isJsxExpression(p) || ts.isVariableDeclaration(p)))) return false;
  }
  if (ts.isJsxExpression(p)) {
    const gp = p.parent;
    if (ts.isJsxAttribute(gp)) return ATTRS.has(gp.name.getText()) || UI_PROPS.has(gp.name.getText());
    return ts.isJsxElement(gp) || ts.isJsxFragment(gp);
  }
  if (ts.isPropertyAssignment(p)) return UI_PROPS.has(p.name.getText());
  if (ts.isVariableDeclaration(p)) return /title|label|description|message|heading|text|placeholder|subtitle|noun|word/i.test(p.name.getText());
  return false;
}
const files = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const messagesPath = "messages/en.json";
const messages = JSON.parse(fs.readFileSync(messagesPath, "utf8"));
const ATTRS = new Set(["placeholder", "title", "aria-label", "alt", "label", "description", "tooltip", "emptyText", "emptyMessage"]);
const ENTITIES = { "&apos;": "'", "&quot;": '"', "&amp;": "&", "&lt;": "<", "&gt;": ">", "&nbsp;": " ", "&mdash;": "—", "&ndash;": "–", "&rsquo;": "’", "&lsquo;": "‘", "&ldquo;": "“", "&rdquo;": "”", "&hellip;": "…", "&middot;": "·", "&#39;": "'", "&rarr;": "→", "&larr;": "←", "&times;": "×", "&bull;": "•" };
const decode = (s) => s.replace(/&[#a-z0-9]+;/gi, (m) => ENTITIES[m] ?? m);
const hasWords = (s) => /[A-Za-z]{2,}/.test(s);
const report = { files: 0, strings: 0, skipped: [] };
const usedNamespaces = new Map();

function namespaceFor(file) {
  const rel = file.replace(/\\/g, "/").replace(/^src\//, "");
  const base = path.basename(rel, ".tsx");
  const parts = rel.split("/").slice(0, -1);
  let ns = base === "page" || base === "layout" || base === "index" || base === "loading" || base === "error"
    ? parts.filter((p) => p !== "app" && p !== "components" && !p.startsWith("(")).map(cap).join("") + cap(base)
    : base.split(/[-_.]/).map(cap).join("");
  if (usedNamespaces.has(ns) && usedNamespaces.get(ns) !== rel) ns = cap(parts.at(-1) ?? "x") + ns;
  usedNamespaces.set(ns, rel);
  return ns.replace(/[^A-Za-z0-9]/g, "");
}
function cap(s) { return s.replace(/[\[\]]/g, "").split(/[-_]/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(""); }
function keyFor(text, bucket) {
  for (const [k, v] of Object.entries(bucket)) if (v === text) return k;
  const words = text.replace(/\{[^}]*\}/g, " ").replace(/[^A-Za-z0-9 ]/g, " ").trim().split(/\s+/).filter(Boolean).slice(0, 5);
  let key = words.map((w, i) => (i ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase())).join("") || "text";
  if (/^[0-9]/.test(key)) key = "n" + key;
  let k = key, n = 2;
  while (bucket[k] !== undefined && bucket[k] !== text) k = key + n++;
  bucket[k] = text;
  return k;
}
const isComponentName = (n) => !!n && /^[A-Z]/.test(n);
function functionName(fn) {
  if (ts.isFunctionDeclaration(fn) || ts.isFunctionExpression(fn)) {
    if (fn.name) return fn.name.text;
    if (fn.modifiers?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword)) return "Default";
  }
  let p = fn.parent;
  while (p && (ts.isCallExpression(p) || ts.isParenthesizedExpression(p) || ts.isAsExpression(p))) p = p.parent;
  if (p && ts.isVariableDeclaration(p) && ts.isIdentifier(p.name)) return p.name.text;
  if (p && ts.isExportAssignment(p)) return "Default";
  return undefined;
}
function componentOf(node) {
  for (let p = node.parent; p; p = p.parent) {
    if ((ts.isFunctionDeclaration(p) || ts.isArrowFunction(p) || ts.isFunctionExpression(p)) && isComponentName(functionName(p))) return p;
  }
  return undefined;
}
const SIMPLE = (e) => ts.isIdentifier(e) || ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e) || ts.isNumericLiteral(e);
function placeholderName(e, sf, taken) {
  let name = ts.isPropertyAccessExpression(e) ? e.name.text : ts.isIdentifier(e) ? e.text : "value";
  if (name === "length" && ts.isPropertyAccessExpression(e)) name = (ts.isIdentifier(e.expression) ? e.expression.text : "items") + "Count";
  name = name.replace(/[^A-Za-z0-9_]/g, "") || "value";
  let n = name, i = 2;
  while (taken.has(n) && taken.get(n) !== e.getText(sf)) n = name + i++;
  taken.set(n, e.getText(sf));
  return n;
}

for (const file of files) {
  const src = fs.readFileSync(file, "utf8");
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const existing = src.match(/const (\w+) = (?:await getTranslations|useTranslations)\("(\w+)"\)/);
  const ns = existing ? existing[2] : namespaceFor(file);
  const bucket = (messages[ns] ??= {});
  const edits = []; // {start,end,text}
  const components = new Map(); // fn -> true
  let tName = "t";
  const declaresT = (n) => { let found = false; const v = (x) => { if (found) return; if ((ts.isParameter(x) || ts.isVariableDeclaration(x) || ts.isBindingElement(x)) && ts.isIdentifier(x.name) && x.name.text === "t") found = true; ts.forEachChild(x, v); }; v(n); return found; };
  if (existing) tName = existing[1];
  else if (declaresT(sf)) tName = "tr";

  const claim = (node) => {
    const fn = componentOf(node);
    if (!fn) { report.skipped.push(`${file}:${sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1} ${node.getText(sf).slice(0, 60).replace(/\s+/g, " ")}`); return false; }
    components.set(fn, true);
    return true;
  };
  const insideIgnored = (node) => { for (let p = node.parent; p; p = p.parent) { if (ts.isJsxElement(p)) { const tag = p.openingElement.tagName.getText(sf); if (tag === "code" || tag === "pre" || tag === "kbd") return true; } } return false; };

  const handleChildren = (el) => {
    const kids = el.children;
    const texts = kids.filter((c) => ts.isJsxText(c) && hasWords(c.text));
    if (!texts.length || insideIgnored(el)) return false;
    const exprs = kids.filter((c) => ts.isJsxExpression(c));
    const onlySimple = kids.every((c) => ts.isJsxText(c) || (ts.isJsxExpression(c) && c.expression && SIMPLE(c.expression)));
    if (exprs.length && onlySimple) {
      if (!claim(el)) return true;
      const taken = new Map();
      let msg = "", values = [];
      for (const c of kids) {
        if (ts.isJsxText(c)) msg += decode(c.text);
        else { const name = placeholderName(c.expression, sf, taken); msg += `{${name}}`; values.push(`${name}: ${c.expression.getText(sf)}`); }
      }
      msg = msg.replace(/\s+/g, " ").trim();
      const key = keyFor(msg, bucket);
      const first = kids[0], last = kids[kids.length - 1];
      edits.push({ start: first.getStart(sf, false) - (ts.isJsxText(first) ? 0 : 0), end: last.end, text: `{${tName}("${key}", { ${[...new Set(values)].join(", ")} })}`, fullStart: first.pos });
      report.strings++;
      return true;
    }
    return false;
  };

  const visit = (node) => {
    if (ts.isJsxElement(node) && handleChildren(node)) { node.openingElement.attributes.properties.forEach(visitAttr); return; }
    if (ts.isJsxText(node) && hasWords(node.text) && !insideIgnored(node)) {
      const raw = node.text;
      const core = raw.trim();
      if (claim(node)) {
        const startOff = raw.indexOf(core);
        const key = keyFor(decode(core).replace(/\s+/g, " "), bucket);
        edits.push({ start: node.pos + startOff, end: node.pos + startOff + core.length, text: `{${tName}("${key}")}` });
        report.strings++;
      }
    }
    if (ts.isJsxAttribute(node)) visitAttr(node);
    if (EXPR && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && exprCandidate(node)) {
      if (claim(node)) {
        const inJsxChild = ts.isJsxExpression(node.parent) && (ts.isJsxElement(node.parent.parent) || ts.isJsxFragment(node.parent.parent));
        const call = `${tName}("${keyFor(node.text, bucket)}")`;
        edits.push({ start: node.getStart(sf), end: node.end, text: call });
        report.strings++;
      }
    }
    if (ts.isCallExpression(node)) {
      const callee = node.expression.getText(sf);
      if (/^toast(Success|Error|Info|Warning)?$|^toast\.(success|error|info|warning|message)$/.test(callee)) {
        for (const a of node.arguments) {
          if ((ts.isStringLiteral(a) || ts.isNoSubstitutionTemplateLiteral(a)) && hasWords(a.text) && claim(a)) {
            edits.push({ start: a.getStart(sf), end: a.end, text: `${tName}("${keyFor(a.text, bucket)}")` }); report.strings++;
          }
          if (ts.isObjectLiteralExpression(a)) for (const p of a.properties) {
            if (ts.isPropertyAssignment(p) && ["title", "description"].includes(p.name.getText(sf)) && ts.isStringLiteral(p.initializer) && hasWords(p.initializer.text) && claim(p)) {
              edits.push({ start: p.initializer.getStart(sf), end: p.initializer.end, text: `${tName}("${keyFor(p.initializer.text, bucket)}")` }); report.strings++;
            }
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  const visitAttr = (attr) => {
    if (!ts.isJsxAttribute(attr) || !attr.initializer) return;
    const name = attr.name.getText(sf);
    if (!ATTRS.has(name)) return;
    const init = attr.initializer;
    const lit = ts.isStringLiteral(init) ? init : ts.isJsxExpression(init) && init.expression && ts.isStringLiteral(init.expression) ? init.expression : null;
    if (!lit || !hasWords(lit.text) || !claim(attr)) return;
    edits.push({ start: init.getStart(sf), end: init.end, text: `{${tName}("${keyFor(lit.text, bucket)}")}` });
    report.strings++;
  };
  visit(sf);
  if (!components.size) { if (!Object.keys(bucket).length) delete messages[ns]; continue; }

  // Hook insertion per component.
  let usesServer = false, usesClient = false;
  for (const fn of components.keys()) {
    const isAsync = fn.modifiers?.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword);
    const decl = isAsync ? `const ${tName} = await getTranslations("${ns}");` : `const ${tName} = useTranslations("${ns}");`;
    if (isAsync) usesServer = true; else usesClient = true;
    const body = fn.body;
    if (existing && ts.isBlock(body) && body.getText(sf).includes(existing[0])) { if (isAsync) usesServer = false; else usesClient = false; continue; }
    if (ts.isBlock(body)) {
      edits.push({ start: body.getStart(sf) + 1, end: body.getStart(sf) + 1, text: `\n  ${decl}` });
    } else {
      edits.push({ start: body.getStart(sf), end: body.getStart(sf), text: `{\n  ${decl}\n  return (` });
      edits.push({ start: body.end, end: body.end, text: `);\n}` });
    }
  }
  // Imports after the last import (or after "use client").
  const imports = [];
  if (usesClient && !/from "next-intl";/.test(src)) imports.push(`import { useTranslations } from "next-intl";`);
  if (usesServer && !/from "next-intl\/server";/.test(src)) imports.push(`import { getTranslations } from "next-intl/server";`);
  const lastImport = [...sf.statements].filter(ts.isImportDeclaration).at(-1);
  const at = lastImport ? lastImport.end : (sf.statements[0] && ts.isExpressionStatement(sf.statements[0]) ? sf.statements[0].end : 0);
  if (imports.length) edits.push({ start: at, end: at, text: "\n" + imports.join("\n") });

  edits.sort((a, b) => b.start - a.start || b.end - a.end);
  let out = src;
  for (const e of edits) out = out.slice(0, e.start) + e.text + out.slice(e.end);
  report.files++;
  if (WRITE) fs.writeFileSync(file, out);
}
const sortObj = (o) => Object.fromEntries(Object.keys(o).sort().map((k) => [k, typeof o[k] === "object" ? o[k] : o[k]]));
if (WRITE) fs.writeFileSync(messagesPath, JSON.stringify(sortObj(messages), null, 2) + "\n");
console.log(`files ${report.files}, strings ${report.strings}, namespaces ${Object.keys(messages).length}`);
fs.writeFileSync("scripts/i18n/skipped.txt", report.skipped.join("\n") + "\n");
console.log(`skipped ${report.skipped.length} (scripts/i18n/skipped.txt)`);
