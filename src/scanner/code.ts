import { parse } from "@babel/parser";
import type { Node } from "@babel/types";
import type { Files } from "./types";
import { isScript } from "./paths";

export type Import = { spec: string; name: string | "*" | "default" };

export interface Module {
  path: string;
  text: string;
  ast: Node;
  /** Every named function or initialised variable in the file, by name. */
  defs: Map<string, Node>;
  imports: Map<string, Import>;
  /** Exported name to its node, or to a local name. */
  exports: Map<string, Node | string>;
  reExports: Map<string, Import>;
  directives: string[];
}

type AnyNode = Node & Record<string, unknown>;
const isNode = (v: unknown): v is AnyNode => !!v && typeof v === "object" && typeof (v as { type?: unknown }).type === "string";

export function children(node: Node): Node[] {
  const out: Node[] = [];
  for (const [key, value] of Object.entries(node)) {
    if (key === "loc" || key.endsWith("Comments") || key === "extra" || key === "errors" || key === "typeAnnotation") continue;
    if (Array.isArray(value)) for (const v of value) isNode(v) && out.push(v);
    else if (isNode(value)) out.push(value);
  }
  return out;
}

export function walk(node: Node, visit: (node: Node, parents: Node[]) => void | false, parents: Node[] = []): void {
  if (visit(node, parents) === false) return;
  parents.push(node);
  for (const child of children(node)) walk(child, visit, parents);
  parents.pop();
}

export const lineOf = (node: Node) => node.loc?.start.line ?? 1;

/** "prisma.user.create" for prisma.user.create(...), and "supabase.from.insert" for supabase.from("x").insert(...). */
export function chain(node: Node | null | undefined): string {
  if (!node) return "";
  switch (node.type) {
    case "Identifier":
      return node.name;
    case "ThisExpression":
      return "this";
    case "MemberExpression":
    case "OptionalMemberExpression": {
      const prop = node.property.type === "Identifier" && !node.computed ? node.property.name : node.property.type === "StringLiteral" ? node.property.value : "?";
      return `${chain(node.object as Node)}.${prop}`;
    }
    case "CallExpression":
    case "OptionalCallExpression":
      return chain(node.callee as Node);
    case "NewExpression":
      return chain(node.callee as Node);
    case "AwaitExpression":
      return chain(node.argument);
    case "TSNonNullExpression":
    case "TSAsExpression":
    case "ParenthesizedExpression":
      return chain(node.expression);
    default:
      return "";
  }
}

export const unwrap = (node: Node): Node =>
  node.type === "TSAsExpression" || node.type === "TSSatisfiesExpression" || node.type === "TSNonNullExpression" || node.type === "ParenthesizedExpression"
    ? unwrap(node.expression)
    : node.type === "AwaitExpression"
      ? unwrap(node.argument)
      : node;

const requireSpec = (node: Node | null | undefined): string | null => {
  if (node?.type !== "CallExpression" || node.callee.type !== "Identifier" || node.callee.name !== "require") return null;
  const arg = node.arguments[0];
  return arg?.type === "StringLiteral" ? arg.value : null;
};

const nameOf = (node: Node): string => (node.type === "Identifier" ? node.name : node.type === "StringLiteral" ? node.value : "");

function buildModule(path: string, text: string): Module | null {
  let ast: Node;
  try {
    ast = parse(text, {
      sourceType: "unambiguous",
      errorRecovery: true,
      allowReturnOutsideFunction: true,
      plugins: /\.[mc]?tsx?$/.test(path) ? (/\.tsx$/.test(path) ? ["typescript", "jsx", "decorators-legacy"] : ["typescript", "decorators-legacy"]) : ["jsx", "decorators-legacy"],
    }) as unknown as Node;
  } catch {
    return null;
  }
  const m: Module = { path, text, ast, defs: new Map(), imports: new Map(), exports: new Map(), reExports: new Map(), directives: [] };
  if (ast.type === "File") m.directives = ast.program.directives.map((d) => d.value.value);

  walk(ast, (n) => {
    if (n.type === "FunctionDeclaration" && n.id) m.defs.set(n.id.name, n);
    else if (n.type === "ClassDeclaration" && n.id) m.defs.set(n.id.name, n);
    else if (n.type === "VariableDeclarator") {
      const spec = requireSpec(n.init);
      if (n.id.type === "Identifier") {
        if (spec) m.imports.set(n.id.name, { spec, name: "*" });
        else if (n.init && !m.defs.has(n.id.name)) m.defs.set(n.id.name, n.init);
      } else if (n.id.type === "ObjectPattern" && spec) {
        for (const p of n.id.properties)
          if (p.type === "ObjectProperty" && p.value.type === "Identifier") m.imports.set(p.value.name, { spec, name: nameOf(p.key) });
      }
    } else if (n.type === "ImportDeclaration" && n.importKind !== "type") {
      for (const s of n.specifiers)
        m.imports.set(s.local.name, {
          spec: n.source.value,
          name: s.type === "ImportSpecifier" ? nameOf(s.imported) : s.type === "ImportDefaultSpecifier" ? "default" : "*",
        });
    } else if (n.type === "ExportNamedDeclaration") {
      const d = n.declaration;
      if ((d?.type === "FunctionDeclaration" || d?.type === "ClassDeclaration") && d.id) m.exports.set(d.id.name, d);
      else if (d?.type === "VariableDeclaration") {
        for (const v of d.declarations) if (v.id.type === "Identifier" && v.init) m.exports.set(v.id.name, v.init);
      }
      for (const s of n.specifiers) {
        if (s.type !== "ExportSpecifier") continue;
        const exported = nameOf(s.exported);
        if (n.source) m.reExports.set(exported, { spec: n.source.value, name: nameOf(s.local) });
        else m.exports.set(exported, nameOf(s.local));
      }
    } else if (n.type === "ExportDefaultDeclaration") {
      m.exports.set("default", n.declaration.type === "Identifier" ? n.declaration.name : n.declaration);
    } else if (n.type === "AssignmentExpression" && n.left.type === "MemberExpression") {
      const target = chain(n.left);
      if (target === "module.exports") {
        m.exports.set("default", n.right.type === "Identifier" ? n.right.name : n.right);
        if (n.right.type === "ObjectExpression")
          for (const p of n.right.properties) {
            if (p.type === "ObjectProperty") m.exports.set(nameOf(p.key), p.value.type === "Identifier" ? p.value.name : p.value);
            else if (p.type === "ObjectMethod") m.exports.set(nameOf(p.key), p);
          }
      } else {
        const named = /^(?:module\.)?exports\.(\w+)$/.exec(target);
        if (named) m.exports.set(named[1]!, n.right);
      }
    }
  });
  return m;
}

const EXTENSIONS = ["", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".mts", "/index.ts", "/index.tsx", "/index.js", "/index.jsx"];

export class Project {
  private cache = new Map<string, Module | null>();
  /** Script files the parser could not read, so the report can say so. */
  unreadable: string[] = [];
  constructor(readonly files: Files) {}

  module(path: string): Module | null {
    let m = this.cache.get(path);
    if (m === undefined) {
      const text = this.files.get(path);
      m = text !== undefined && isScript(path) ? buildModule(path, text) : null;
      if (text !== undefined && isScript(path) && !m) this.unreadable.push(path);
      this.cache.set(path, m);
    }
    return m;
  }

  resolve(from: string, spec: string): string | null {
    const dir = from.split("/").slice(0, -1);
    const candidates: string[] = [];
    if (spec.startsWith(".")) {
      const parts = [...dir];
      for (const p of spec.split("/")) {
        if (p === "..") parts.pop();
        else if (p !== ".") parts.push(p);
      }
      candidates.push(parts.join("/"));
    } else {
      const alias = /^(?:@|~|#|\$lib)\/(.+)$/.exec(spec);
      if (!alias) return null;
      for (let i = dir.length; i >= 0; i--) {
        const base = dir.slice(0, i);
        candidates.push([...base, "src", alias[1]].join("/"), [...base, alias[1]].join("/"));
      }
    }
    for (const c of candidates) {
      const bare = c.replace(/\.(m|c)?jsx?$/, "");
      for (const stem of bare === c ? [c] : [c, bare]) for (const ext of EXTENSIONS) if (isScript(stem + ext) && this.files.has(stem + ext)) return stem + ext;
    }
    return null;
  }

  exported(m: Module, name: string, depth = 4): { node: Node; module: Module } | null {
    if (depth === 0) return null;
    const e = m.exports.get(name);
    if (typeof e === "string") return this.lookup(m, e, depth - 1);
    if (e) return { node: e, module: m };
    const re = m.reExports.get(name);
    if (re) return this.follow(m, re, depth - 1);
    return null;
  }

  private follow(m: Module, imp: Import, depth: number) {
    const path = this.resolve(m.path, imp.spec);
    const target = path ? this.module(path) : null;
    return target && imp.name !== "*" ? this.exported(target, imp.name, depth) : null;
  }

  /** Finds what a name (or `controller.create`) refers to, across files. */
  lookup(m: Module, name: string, depth = 4): { node: Node; module: Module } | null {
    const [root, prop] = name.split(".") as [string, string?];
    const imp = m.imports.get(root);
    if (imp) {
      if (!prop) return this.follow(m, imp.name === "*" ? { ...imp, name: "default" } : imp, depth);
      const path = this.resolve(m.path, imp.spec);
      const target = path ? this.module(path) : null;
      if (!target) return null;
      if (imp.name === "*") return this.exported(target, prop, depth);
      const owner = this.exported(target, imp.name, depth);
      return owner ? this.member(owner, prop) : null;
    }
    const def = m.defs.get(root);
    if (!def) return null;
    const own = { node: def, module: m };
    return prop ? this.member(own, prop) : own;
  }

  private member(owner: { node: Node; module: Module }, prop: string) {
    const node = unwrap(owner.node);
    if (node.type === "ObjectExpression") {
      for (const p of node.properties) {
        if (p.type === "ObjectMethod" && nameOf(p.key) === prop) return { node: p as Node, module: owner.module };
        if (p.type === "ObjectProperty" && nameOf(p.key) === prop)
          return p.value.type === "Identifier" ? this.lookup(owner.module, p.value.name) : { node: p.value as Node, module: owner.module };
      }
    }
    return null;
  }
}

export const isFunction = (n: Node) =>
  n.type === "FunctionDeclaration" || n.type === "FunctionExpression" || n.type === "ArrowFunctionExpression" || n.type === "ObjectMethod";
