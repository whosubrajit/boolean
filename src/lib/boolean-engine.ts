// ──────────────────────────────────────────────────────────────
// Boolean Expression Parser & Step-by-Step Algebraic Simplifier
//
// Laws followed (from standard Boolean Algebra textbook):
//   Postulate 2: Identity       (a) x+0=x          (b) x·1=x
//   Postulate 3: Commutative    (a) x+y=y+x        (b) x·y=y·x
//   Postulate 4: Distributive   (a) x(y+z)=xy+xz   (b) x+yz=(x+y)(x+z)
//   Postulate 5: Complement     (a) x+x'=1          (b) x·x'=0
//   Theorem 1:   Idempotent     (a) x+x=x           (b) x·x=x
//   Theorem 2:   Dominance      (a) x+1=1            (b) x·0=0
//   Theorem 3:   Involution     (x')'=x
//   Theorem 4:   Associative    (a) x+(y+z)=(x+y)+z (b) x·(y·z)=(x·y)·z
//   Theorem 5:   DeMorgan       (a) (x+y)'=x'·y'    (b) (xy)'=x'+y'
//   Theorem 6:   Absorption     (a) x+xy=x           (b) x·(x+y)=x
//   Theorem 7:   Consensus      AB+A'C+BC = AB+A'C
// ──────────────────────────────────────────────────────────────

// ── AST Node Types ──────────────────────────────────────────

export type BoolNode =
  | { type: "var"; name: string }
  | { type: "const"; value: 0 | 1 }
  | { type: "not"; operand: BoolNode }
  | { type: "and"; operands: BoolNode[] }
  | { type: "or"; operands: BoolNode[] }
  | { type: "xor"; operands: BoolNode[] }
  | { type: "xnor"; operands: BoolNode[] };

function cloneNode(n: BoolNode): BoolNode {
  switch (n.type) {
    case "var": return { type: "var", name: n.name };
    case "const": return { type: "const", value: n.value };
    case "not": return { type: "not", operand: cloneNode(n.operand) };
    case "and": return { type: "and", operands: n.operands.map(cloneNode) };
    case "or": return { type: "or", operands: n.operands.map(cloneNode) };
    case "xor": return { type: "xor", operands: n.operands.map(cloneNode) };
    case "xnor": return { type: "xnor", operands: n.operands.map(cloneNode) };
  }
}

// ── Tokenizer ───────────────────────────────────────────────

type Token =
  | { type: "VAR"; value: string }
  | { type: "CONST"; value: "0" | "1" }
  | { type: "NOT" }
  | { type: "OR" }
  | { type: "XOR" }
  | { type: "XNOR" }
  | { type: "LPAREN" }
  | { type: "RPAREN" };

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const src = input
    .replace(/XNOR/gi, "⊙")
    .replace(/XOR/gi, "^")
    .replace(/\s+/g, "");

  while (i < src.length) {
    const ch = src[i];
    if (/[a-zA-Z]/.test(ch)) {
      tokens.push({ type: "VAR", value: ch });
      i++;
    } else if (ch === "0" || ch === "1") {
      tokens.push({ type: "CONST", value: ch });
      i++;
    } else if (ch === "'" || ch === "\u2019" || ch === "\u02BC" || ch === "`" || ch === "\u2018") {
      tokens.push({ type: "NOT" });
      i++;
    } else if (ch === "+" || ch === "|") {
      tokens.push({ type: "OR" });
      i++;
    } else if (ch === "^" || ch === "⊕") {
      tokens.push({ type: "XOR" });
      i++;
    } else if (ch === "⊙" || ch === "≡") {
      tokens.push({ type: "XNOR" });
      i++;
    } else if (ch === "(" || ch === "[") {
      tokens.push({ type: "LPAREN" });
      i++;
    } else if (ch === ")" || ch === "]") {
      tokens.push({ type: "RPAREN" });
      i++;
    } else if (ch === "\u00B7" || ch === "*" || ch === "." || ch === "&") {
      i++;
    } else if (ch === "!" || ch === "~" || ch === "\u00AC") {
      tokens.push({ type: "NOT" });
      i++;
    } else {
      throw new Error(`Unexpected character: '${ch}' at position ${i}`);
    }
  }
  return tokens;
}

// ── Parser ──────────────────────────────────────────────────

class Parser {
  private tokens: Token[];
  private pos: number;

  constructor(tokens: Token[]) {
    this.tokens = tokens;
    this.pos = 0;
  }

  private peek(): Token | null {
    return this.pos < this.tokens.length ? this.tokens[this.pos] : null;
  }

  private consume(type: Token["type"]): Token {
    const t = this.peek();
    if (!t || t.type !== type)
      throw new Error(`Expected ${type}, got ${t ? t.type : "EOF"}`);
    this.pos++;
    return t;
  }

  parse(): BoolNode {
    const node = this.parseExpr();
    if (this.pos < this.tokens.length)
      throw new Error(`Unexpected token at position ${this.pos}`);
    return node;
  }

  private parseExpr(): BoolNode {
    const terms: BoolNode[] = [this.parseXorExpr()];
    while (this.peek()?.type === "OR") {
      this.consume("OR");
      terms.push(this.parseXorExpr());
    }
    return terms.length === 1 ? terms[0] : { type: "or", operands: terms };
  }

  private parseXorExpr(): BoolNode {
    let node = this.parseTerm();
    while (true) {
      const t = this.peek();
      if (t?.type === "XOR") {
        this.consume("XOR");
        node = { type: "xor", operands: [node, this.parseTerm()] };
      } else if (t?.type === "XNOR") {
        this.consume("XNOR");
        node = { type: "xnor", operands: [node, this.parseTerm()] };
      } else {
        break;
      }
    }
    return node;
  }

  private parseTerm(): BoolNode {
    const factors: BoolNode[] = [this.parseFactor()];
    while (this.peek() && this.canStartFactor(this.peek()!)) {
      factors.push(this.parseFactor());
    }
    return factors.length === 1 ? factors[0] : { type: "and", operands: factors };
  }

  private canStartFactor(t: Token): boolean {
    return t.type === "VAR" || t.type === "CONST" || t.type === "LPAREN" || t.type === "NOT";
  }

  private parseFactor(): BoolNode {
    const t = this.peek();
    if (t?.type === "NOT") {
      this.consume("NOT");
      const inner = this.parseFactor();
      return { type: "not", operand: inner };
    }
    let node = this.parseAtom();
    while (this.peek()?.type === "NOT") {
      this.consume("NOT");
      node = { type: "not", operand: node };
    }
    return node;
  }

  private parseAtom(): BoolNode {
    const t = this.peek();
    if (!t) throw new Error("Unexpected end of expression");
    if (t.type === "VAR") {
      this.consume("VAR");
      return { type: "var", name: (t as { type: "VAR"; value: string }).value };
    }
    if (t.type === "CONST") {
      this.consume("CONST");
      return { type: "const", value: (t as { type: "CONST"; value: string }).value === "1" ? 1 : 0 };
    }
    if (t.type === "LPAREN") {
      this.consume("LPAREN");
      const inner = this.parseExpr();
      this.consume("RPAREN");
      return inner;
    }
    throw new Error(`Unexpected token: ${t.type}`);
  }
}

export function parseBoolExpr(input: string): BoolNode {
  const tokens = tokenize(input);
  if (tokens.length === 0) throw new Error("Empty expression");
  return new Parser(tokens).parse();
}

// ── AST → String ────────────────────────────────────────────

export function nodeToString(node: BoolNode): string {
  switch (node.type) {
    case "var": return node.name;
    case "const": return String(node.value);
    case "not": {
      const inner = node.operand;
      if (inner.type === "var" || inner.type === "const")
        return nodeToString(inner) + "'";
      return "(" + nodeToString(inner) + ")'";
    }
    case "and":
      return node.operands.map((op) =>
        (op.type === "or" || op.type === "xor" || op.type === "xnor") ? "(" + nodeToString(op) + ")" : nodeToString(op)
      ).join("");
    case "or":
      return node.operands.map((op) => nodeToString(op)).join(" + ");
    case "xor":
      return node.operands.map((op) =>
        (op.type === "or" || op.type === "xor" || op.type === "xnor") ? "(" + nodeToString(op) + ")" : nodeToString(op)
      ).join(" ⊕ ");
    case "xnor":
      return node.operands.map((op) =>
        (op.type === "or" || op.type === "xor" || op.type === "xnor") ? "(" + nodeToString(op) + ")" : nodeToString(op)
      ).join(" ⊙ ");
  }
}

// ── Node comparison ─────────────────────────────────────────

function nodeKey(n: BoolNode): string {
  switch (n.type) {
    case "var": return `V:${n.name}`;
    case "const": return `C:${n.value}`;
    case "not": return `N:${nodeKey(n.operand)}`;
    case "and": return `A(${n.operands.map(nodeKey).sort().join(",")})`;
    case "or": return `O(${n.operands.map(nodeKey).sort().join(",")})`;
    case "xor": return `X(${n.operands.map(nodeKey).sort().join(",")})`;
    case "xnor": return `XN(${n.operands.map(nodeKey).sort().join(",")})`;
  }
}

function nodesEqual(a: BoolNode, b: BoolNode): boolean {
  return nodeKey(a) === nodeKey(b);
}

// ── Evaluate ────────────────────────────────────────────────

export function evaluate(node: BoolNode, vars: Record<string, 0 | 1>): 0 | 1 {
  switch (node.type) {
    case "var":
      if (!(node.name in vars)) throw new Error(`Undefined variable: ${node.name}`);
      return vars[node.name];
    case "const": return node.value;
    case "not": return evaluate(node.operand, vars) === 1 ? 0 : 1;
    case "and": return node.operands.every((op) => evaluate(op, vars) === 1) ? 1 : 0;
    case "or": return node.operands.some((op) => evaluate(op, vars) === 1) ? 1 : 0;
    case "xor": {
      let r = 0;
      for (const op of node.operands) r ^= evaluate(op, vars);
      return (r & 1) as 0 | 1;
    }
    case "xnor": {
      let r = evaluate(node.operands[0], vars);
      for (let i = 1; i < node.operands.length; i++) {
        r = r === evaluate(node.operands[i], vars) ? 1 : 0;
      }
      return r as 0 | 1;
    }
  }
}

export function extractVariables(node: BoolNode): string[] {
  const vars = new Set<string>();
  (function walk(n: BoolNode) {
    if (n.type === "var") vars.add(n.name);
    else if (n.type === "not") walk(n.operand);
    else if (n.type === "and" || n.type === "or" || n.type === "xor" || n.type === "xnor") n.operands.forEach(walk);
  })(node);
  return [...vars].sort();
}

// ── Truth Table ─────────────────────────────────────────────

export interface TruthTableRow {
  assignment: Record<string, 0 | 1>;
  result: 0 | 1;
}

export function buildTruthTable(node: BoolNode, vars: string[]): TruthTableRow[] {
  const rows: TruthTableRow[] = [];
  const n = vars.length;
  for (let i = 0; i < (1 << n); i++) {
    const assignment: Record<string, 0 | 1> = {};
    for (let j = 0; j < n; j++) {
      assignment[vars[j]] = ((i >> (n - 1 - j)) & 1) as 0 | 1;
    }
    rows.push({ assignment, result: evaluate(node, assignment) });
  }
  return rows;
}

// ══════════════════════════════════════════════════════════════
// TRANSFORMS — each named after the exact textbook law
// ══════════════════════════════════════════════════════════════

type TransformResult = { node: BoolNode; changed: boolean };

// ── XOR / XNOR Expansion ────────────────────────────────────

function applyXorExpansion(n: BoolNode): TransformResult & { law?: string } {
  if (n.type === "not") {
    const r = applyXorExpansion(n.operand);
    return { node: { type: "not", operand: r.node }, changed: r.changed, law: r.law };
  }
  if (n.type === "and" || n.type === "or" || n.type === "xor" || n.type === "xnor") {
    let changed = false;
    let law: string | undefined;
    let ops = n.operands.map((op) => {
      const r = applyXorExpansion(op);
      if (r.changed) { changed = true; law = r.law; }
      return r.node;
    });

    if (n.type === "xor") {
      let result = ops[0];
      for (let i = 1; i < ops.length; i++) {
        const A = result;
        const B = ops[i];
        result = {
          type: "or",
          operands: [
            { type: "and", operands: [cloneNode(A), { type: "not", operand: cloneNode(B) }] },
            { type: "and", operands: [{ type: "not", operand: cloneNode(A) }, cloneNode(B)] }
          ]
        };
      }
      return { node: result, changed: true, law: "Definition of XOR" };
    }

    if (n.type === "xnor") {
      let result = ops[0];
      for (let i = 1; i < ops.length; i++) {
        const A = result;
        const B = ops[i];
        result = {
          type: "or",
          operands: [
            { type: "and", operands: [cloneNode(A), cloneNode(B)] },
            { type: "and", operands: [{ type: "not", operand: cloneNode(A) }, { type: "not", operand: cloneNode(B) }] }
          ]
        };
      }
      return { node: result, changed: true, law: "Definition of XNOR" };
    }

    return { node: { type: n.type, operands: ops }, changed, law };
  }
  return { node: n, changed: false };
}

// ── Theorem 3: Involution — (x')' = x ──────────────────────

function applyInvolution(n: BoolNode): TransformResult {
  if (n.type === "not" && n.operand.type === "not") {
    return { node: cloneNode(n.operand.operand), changed: true };
  }
  if (n.type === "not") {
    const r = applyInvolution(n.operand);
    return { node: { type: "not", operand: r.node }, changed: r.changed };
  }
  if (n.type === "and" || n.type === "or") {
    let changed = false;
    const ops = n.operands.map((op) => {
      const r = applyInvolution(op);
      if (r.changed) changed = true;
      return r.node;
    });
    return { node: { type: n.type, operands: ops }, changed };
  }
  return { node: n, changed: false };
}

// ── Theorem 5: DeMorgan ─────────────────────────────────────
// (a) (x + y)' = x' · y'
// (b) (x · y)' = x' + y'

function applyDeMorgan(n: BoolNode): TransformResult {
  if (n.type === "not") {
    const inner = n.operand;
    if (inner.type === "or") {
      // (a) (x + y)' = x' · y'
      return {
        node: { type: "and", operands: inner.operands.map((op) => ({ type: "not" as const, operand: cloneNode(op) })) },
        changed: true,
      };
    }
    if (inner.type === "and") {
      // (b) (xy)' = x' + y'
      return {
        node: { type: "or", operands: inner.operands.map((op) => ({ type: "not" as const, operand: cloneNode(op) })) },
        changed: true,
      };
    }
    const r = applyDeMorgan(inner);
    return { node: { type: "not", operand: r.node }, changed: r.changed };
  }
  if (n.type === "and" || n.type === "or") {
    let changed = false;
    const ops = n.operands.map((op) => {
      const r = applyDeMorgan(op);
      if (r.changed) changed = true;
      return r.node;
    });
    return { node: { type: n.type, operands: ops }, changed };
  }
  return { node: n, changed: false };
}

// ── Theorem 4: Associative — flatten nested AND/OR ──────────
// (a) x+(y+z) = (x+y)+z    (b) x·(y·z) = (x·y)·z

function applyAssociative(n: BoolNode): TransformResult {
  if (n.type === "and" || n.type === "or") {
    let changed = false;
    let ops: BoolNode[] = [];
    for (const op of n.operands) {
      const r = applyAssociative(op);
      if (r.changed) changed = true;
      if (r.node.type === n.type) {
        ops.push(...(r.node as { operands: BoolNode[] }).operands);
        changed = true;
      } else {
        ops.push(r.node);
      }
    }
    if (ops.length === 1) return { node: ops[0], changed: true };
    return { node: { type: n.type, operands: ops }, changed };
  }
  if (n.type === "not") {
    const r = applyAssociative(n.operand);
    return { node: { type: "not", operand: r.node }, changed: r.changed };
  }
  return { node: n, changed: false };
}

// ── Postulate 4(a): Distributive — x(y+z) = xy + xz ────────

function applyDistributive(n: BoolNode): TransformResult {
  if (n.type === "not") {
    const r = applyDistributive(n.operand);
    return { node: { type: "not", operand: r.node }, changed: r.changed };
  }
  if (n.type === "or") {
    let changed = false;
    const ops = n.operands.map((op) => {
      const r = applyDistributive(op);
      if (r.changed) changed = true;
      return r.node;
    });
    return { node: { type: "or", operands: ops }, changed };
  }
  if (n.type === "and") {
    const ops = n.operands.map((op) => {
      const r = applyDistributive(op);
      return r;
    });
    const newOps = ops.map((o) => o.node);
    const childChanged = ops.some((o) => o.changed);

    // Find first OR child
    const orIdx = newOps.findIndex((op) => op.type === "or");
    if (orIdx === -1) {
      return { node: { type: "and", operands: newOps }, changed: childChanged };
    }

    const orNode = newOps[orIdx] as { type: "or"; operands: BoolNode[] };
    const rest = newOps.filter((_, i) => i !== orIdx);

    // x(y+z) = xy + xz
    const distributed: BoolNode[] = orNode.operands.map((orOp) => {
      const andOps = [...rest.map(cloneNode), cloneNode(orOp)];
      return andOps.length === 1 ? andOps[0] : { type: "and" as const, operands: andOps };
    });

    return { node: { type: "or", operands: distributed }, changed: true };
  }
  return { node: n, changed: false };
}

// ── Postulate 5: Complement ─────────────────────────────────
// (a) x + x' = 1     (b) x · x' = 0

function isComplement(a: BoolNode, b: BoolNode): boolean {
  if (a.type === "not" && nodesEqual(a.operand, b)) return true;
  if (b.type === "not" && nodesEqual(b.operand, a)) return true;
  return false;
}

function applyComplement(n: BoolNode): TransformResult {
  if (n.type === "not") {
    const r = applyComplement(n.operand);
    return { node: { type: "not", operand: r.node }, changed: r.changed };
  }
  if (n.type === "and") {
    let changed = false;
    const ops = n.operands.map((op) => {
      const r = applyComplement(op);
      if (r.changed) changed = true;
      return r.node;
    });
    // (b) x · x' = 0
    for (let i = 0; i < ops.length; i++) {
      for (let j = i + 1; j < ops.length; j++) {
        if (isComplement(ops[i], ops[j])) {
          return { node: { type: "const", value: 0 }, changed: true };
        }
      }
    }
    return { node: { type: "and", operands: ops }, changed };
  }
  if (n.type === "or") {
    let changed = false;
    const ops = n.operands.map((op) => {
      const r = applyComplement(op);
      if (r.changed) changed = true;
      return r.node;
    });
    // (a) x + x' = 1
    for (let i = 0; i < ops.length; i++) {
      for (let j = i + 1; j < ops.length; j++) {
        if (isComplement(ops[i], ops[j])) {
          return { node: { type: "const", value: 1 }, changed: true };
        }
      }
    }
    return { node: { type: "or", operands: ops }, changed };
  }
  return { node: n, changed: false };
}

// ── Postulate 2: Identity — x+0=x, x·1=x ───────────────────
// ── Theorem 2: Dominance — x+1=1, x·0=0 ────────────────────
// (Combined: returns the law name that was applied)

function applyIdentityAndDominance(n: BoolNode): TransformResult & { law?: string } {
  if (n.type === "not") {
    // NOT(0) = 1, NOT(1) = 0 (by Postulate 5 and Identity)
    if (n.operand.type === "const") {
      return { node: { type: "const", value: n.operand.value === 1 ? 0 : 1 }, changed: true, law: "Postulate 5: Complement" };
    }
    const r = applyIdentityAndDominance(n.operand);
    return { node: { type: "not", operand: r.node }, changed: r.changed, law: r.law };
  }
  if (n.type === "and") {
    let changed = false;
    let law: string | undefined;
    let ops = n.operands.map((op) => {
      const r = applyIdentityAndDominance(op);
      if (r.changed) { changed = true; law = r.law; }
      return r.node;
    });
    // Theorem 2(b): x · 0 = 0
    if (ops.some((op) => op.type === "const" && op.value === 0))
      return { node: { type: "const", value: 0 }, changed: true, law: "Theorem 2: x·0 = 0" };
    // Postulate 2(b): x · 1 = x
    const filtered = ops.filter((op) => !(op.type === "const" && op.value === 1));
    if (filtered.length < ops.length) {
      if (filtered.length === 0) return { node: { type: "const", value: 1 }, changed: true, law: "Postulate 2: x·1 = x" };
      if (filtered.length === 1) return { node: filtered[0], changed: true, law: "Postulate 2: x·1 = x" };
      return { node: { type: "and", operands: filtered }, changed: true, law: "Postulate 2: x·1 = x" };
    }
    return { node: { type: "and", operands: ops }, changed, law };
  }
  if (n.type === "or") {
    let changed = false;
    let law: string | undefined;
    let ops = n.operands.map((op) => {
      const r = applyIdentityAndDominance(op);
      if (r.changed) { changed = true; law = r.law; }
      return r.node;
    });
    // Theorem 2(a): x + 1 = 1
    if (ops.some((op) => op.type === "const" && op.value === 1))
      return { node: { type: "const", value: 1 }, changed: true, law: "Theorem 2: x+1 = 1" };
    // Postulate 2(a): x + 0 = x
    const filtered = ops.filter((op) => !(op.type === "const" && op.value === 0));
    if (filtered.length < ops.length) {
      if (filtered.length === 0) return { node: { type: "const", value: 0 }, changed: true, law: "Postulate 2: x+0 = x" };
      if (filtered.length === 1) return { node: filtered[0], changed: true, law: "Postulate 2: x+0 = x" };
      return { node: { type: "or", operands: filtered }, changed: true, law: "Postulate 2: x+0 = x" };
    }
    return { node: { type: "or", operands: ops }, changed, law };
  }
  return { node: n, changed: false };
}

// ── Theorem 1: Idempotent — x+x=x, x·x=x ──────────────────

function applyIdempotent(n: BoolNode): TransformResult {
  if (n.type === "not") {
    const r = applyIdempotent(n.operand);
    return { node: { type: "not", operand: r.node }, changed: r.changed };
  }
  if (n.type === "and" || n.type === "or") {
    let changed = false;
    let ops = n.operands.map((op) => {
      const r = applyIdempotent(op);
      if (r.changed) changed = true;
      return r.node;
    });
    const seen = new Set<string>();
    const unique: BoolNode[] = [];
    for (const op of ops) {
      const key = nodeKey(op);
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(op);
      } else {
        changed = true;
      }
    }
    if (unique.length === 1) return { node: unique[0], changed };
    return { node: { type: n.type, operands: unique }, changed };
  }
  return { node: n, changed: false };
}

// ── Theorem 6: Absorption ───────────────────────────────────
// (a) x + xy = x
// (b) x · (x + y) = x

function applyAbsorption(n: BoolNode): TransformResult {
  if (n.type === "not") {
    const r = applyAbsorption(n.operand);
    return { node: { type: "not", operand: r.node }, changed: r.changed };
  }
  if (n.type === "or") {
    // (a) x + xy = x
    let changed = false;
    let ops = n.operands.map((op) => {
      const r = applyAbsorption(op);
      if (r.changed) changed = true;
      return r.node;
    });

    const keep: boolean[] = ops.map(() => true);
    for (let i = 0; i < ops.length; i++) {
      if (!keep[i]) continue;
      for (let j = 0; j < ops.length; j++) {
        if (i === j || !keep[j]) continue;
        // Check if ops[i] absorbs ops[j]
        // ops[i] = x, ops[j] = xy → x absorbs xy
        if (isSubProduct(ops[i], ops[j])) {
          keep[j] = false;
          changed = true;
        }
      }
    }
    const filtered = ops.filter((_, i) => keep[i]);
    if (filtered.length === 1) return { node: filtered[0], changed };
    return { node: { type: "or", operands: filtered }, changed };
  }
  if (n.type === "and") {
    // (b) x · (x + y) = x
    let changed = false;
    let ops = n.operands.map((op) => {
      const r = applyAbsorption(op);
      if (r.changed) changed = true;
      return r.node;
    });

    const keep: boolean[] = ops.map(() => true);
    for (let i = 0; i < ops.length; i++) {
      if (!keep[i]) continue;
      for (let j = 0; j < ops.length; j++) {
        if (i === j || !keep[j]) continue;
        // x · (x + y) = x: if ops[j] is OR and contains ops[i]
        if (ops[j].type === "or") {
          const orOps = (ops[j] as { operands: BoolNode[] }).operands;
          if (orOps.some((o) => nodesEqual(o, ops[i]))) {
            keep[j] = false;
            changed = true;
          }
        }
      }
    }
    const filtered = ops.filter((_, i) => keep[i]);
    if (filtered.length === 1) return { node: filtered[0], changed };
    return { node: { type: "and", operands: filtered }, changed };
  }
  return { node: n, changed: false };
}

// Check if `a` is a sub-product of `b` (all literals of a appear in b, and b has more)
function isSubProduct(a: BoolNode, b: BoolNode): boolean {
  const litsA = getLiterals(a);
  const litsB = getLiterals(b);
  if (!litsA || !litsB) return false;
  if (litsA.length >= litsB.length) return false;
  return litsA.every((la) => litsB.some((lb) => la === lb));
}

function getLiterals(n: BoolNode): string[] | null {
  if (n.type === "var") return [nodeKey(n)];
  if (n.type === "not" && n.operand.type === "var") return [nodeKey(n)];
  if (n.type === "and") {
    const result: string[] = [];
    for (const op of n.operands) {
      const l = getLiterals(op);
      if (!l) return null;
      result.push(...l);
    }
    return result;
  }
  return null;
}

// ── Theorem 7: Consensus ────────────────────────────────────
// AB + A'C + BC = AB + A'C   (BC is the consensus term, redundant)
//
// General: If we have terms T1 containing literal L and T2 containing L',
// and there's a third term T3 whose literals are exactly
// (literals of T1 minus L) ∪ (literals of T2 minus L'),
// then T3 is redundant and can be removed.

function applyConsensus(n: BoolNode): TransformResult {
  if (n.type === "not") {
    const r = applyConsensus(n.operand);
    return { node: { type: "not", operand: r.node }, changed: r.changed };
  }
  if (n.type === "and") {
    let changed = false;
    const ops = n.operands.map((op) => {
      const r = applyConsensus(op);
      if (r.changed) changed = true;
      return r.node;
    });
    return { node: { type: "and", operands: ops }, changed };
  }
  if (n.type === "or") {
    let changed = false;
    let ops = n.operands.map((op) => {
      const r = applyConsensus(op);
      if (r.changed) changed = true;
      return r.node;
    });

    // Get literals for each product term
    const termLiterals: (string[] | null)[] = ops.map(getLiterals);

    const keep: boolean[] = ops.map(() => true);

    for (let i = 0; i < ops.length && !changed; i++) {
      if (!termLiterals[i]) continue;
      for (let j = i + 1; j < ops.length && !changed; j++) {
        if (!termLiterals[j]) continue;

        // Find a variable that appears in complementary form
        const litsI = termLiterals[i]!;
        const litsJ = termLiterals[j]!;

        for (const litI of litsI) {
          // Find its complement
          let compLit: string;
          if (litI.startsWith("N:")) {
            compLit = litI.substring(2); // N:V:x → V:x
          } else {
            compLit = "N:" + litI; // V:x → N:V:x
          }

          if (litsJ.includes(compLit)) {
            // Found complementary pair. Consensus term = remaining lits of I + remaining lits of J
            const remainI = litsI.filter((l) => l !== litI);
            const remainJ = litsJ.filter((l) => l !== compLit);
            const consensusLits = [...new Set([...remainI, ...remainJ])].sort();

            // Check if any other term matches the consensus
            for (let k = 0; k < ops.length; k++) {
              if (k === i || k === j || !keep[k]) continue;
              if (!termLiterals[k]) continue;
              const litsK = [...termLiterals[k]!].sort();
              if (litsK.length === consensusLits.length &&
                  litsK.every((l, idx) => l === consensusLits[idx])) {
                keep[k] = false;
                changed = true;
              }
            }
          }
        }
      }
    }

    if (changed) {
      const filtered = ops.filter((_, i) => keep[i]);
      if (filtered.length === 1) return { node: filtered[0], changed: true };
      return { node: { type: "or", operands: filtered }, changed: true };
    }

    return { node: { type: "or", operands: ops }, changed: false };
  }
  return { node: n, changed: false };
}

// ══════════════════════════════════════════════════════════════
// QUINE-McCLUSKEY (final optimization guarantee)
// ══════════════════════════════════════════════════════════════

interface Implicant {
  minterms: Set<number>;
  mask: number;
  value: number;
}

function countOnes(n: number, bits: number): number {
  let c = 0;
  for (let i = 0; i < bits; i++) if ((n >> i) & 1) c++;
  return c;
}

function implicantToString(imp: Implicant, vars: string[]): string {
  const terms: string[] = [];
  for (let i = vars.length - 1; i >= 0; i--) {
    const bit = vars.length - 1 - i;
    if ((imp.mask >> bit) & 1) continue;
    terms.push((imp.value >> bit) & 1 ? vars[i] : vars[i] + "'");
  }
  return terms.length === 0 ? "1" : terms.join("");
}

function quineMcCluskey(minterms: number[], numVars: number, vars: string[]): string {
  if (minterms.length === 0) return "0";
  if (minterms.length === 1 << numVars) return "1";

  let implicants: Implicant[] = minterms.map((m) => ({
    minterms: new Set([m]), mask: 0, value: m,
  }));
  let primeImplicants: Implicant[] = [];

  while (implicants.length > 0) {
    const used = new Set<number>();
    const next: Map<string, Implicant> = new Map();
    const groups: Map<number, Implicant[]> = new Map();

    for (const imp of implicants) {
      const ones = countOnes(imp.value & ~imp.mask, numVars);
      if (!groups.has(ones)) groups.set(ones, []);
      groups.get(ones)!.push(imp);
    }

    const keys = [...groups.keys()].sort((a, b) => a - b);
    for (let ki = 0; ki < keys.length - 1; ki++) {
      for (const a of groups.get(keys[ki])!) {
        for (const b of groups.get(keys[ki + 1])!) {
          if (a.mask !== b.mask) continue;
          const diff = (a.value ^ b.value) & ~a.mask;
          if (diff === 0 || (diff & (diff - 1)) !== 0) continue;
          const key = `${a.value & ~diff}|${a.mask | diff}`;
          if (!next.has(key)) {
            next.set(key, { minterms: new Set([...a.minterms, ...b.minterms]), mask: a.mask | diff, value: a.value & ~diff });
          } else {
            const e = next.get(key)!;
            for (const m of a.minterms) e.minterms.add(m);
            for (const m of b.minterms) e.minterms.add(m);
          }
          used.add(implicants.indexOf(a));
          used.add(implicants.indexOf(b));
        }
      }
    }

    for (let i = 0; i < implicants.length; i++) {
      if (!used.has(i)) primeImplicants.push(implicants[i]);
    }
    implicants = [...next.values()];
  }

  const seen = new Set<string>();
  primeImplicants = primeImplicants.filter((p) => {
    const k = `${p.value}|${p.mask}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  const uncovered = new Set(minterms);
  const selected: Implicant[] = [];

  for (const mt of minterms) {
    const covering = primeImplicants.filter((pi) => pi.minterms.has(mt));
    if (covering.length === 1 && !selected.includes(covering[0])) {
      selected.push(covering[0]);
      for (const m of covering[0].minterms) uncovered.delete(m);
    }
  }
  while (uncovered.size > 0) {
    let best: Implicant | null = null;
    let bestCount = 0;
    for (const pi of primeImplicants) {
      if (selected.includes(pi)) continue;
      let c = 0;
      for (const m of pi.minterms) if (uncovered.has(m)) c++;
      if (c > bestCount) { bestCount = c; best = pi; }
    }
    if (!best) break;
    selected.push(best);
    for (const m of best.minterms) uncovered.delete(m);
  }

  return selected.map((s) => implicantToString(s, vars)).join(" + ");
}

// ══════════════════════════════════════════════════════════════
// PUBLIC INTERFACE
// ══════════════════════════════════════════════════════════════

export interface Step {
  law: string;
  expression: string;
  detail?: string;
}

export interface SimplificationResult {
  original: string;
  simplified: string;
  variables: string[];
  truthTable: TruthTableRow[];
  steps: Step[];
}

export function simplify(input: string): SimplificationResult {
  const ast = parseBoolExpr(input);
  const vars = extractVariables(ast);
  const original = nodeToString(ast);

  const truthTable = buildTruthTable(ast, vars);
  const minterms = truthTable
    .map((row, idx) => (row.result === 1 ? idx : -1))
    .filter((idx) => idx >= 0);

  const steps: Step[] = [];
  let current = cloneNode(ast);
  let prevExpr = "";

  function recordStep(law: string, detail?: string) {
    const expr = nodeToString(current);
    if (expr !== prevExpr) {
      steps.push({ law, expression: expr, detail });
      prevExpr = expr;
    }
  }

  recordStep("Original Expression");

  // Named transforms in the order they should be tried
  type NamedTransform = {
    name: string;
    fn: (n: BoolNode) => TransformResult & { law?: string };
  };

  const transforms: NamedTransform[] = [
    { name: "Definition of XOR/XNOR", fn: applyXorExpansion },
    { name: "Theorem 3: Involution — (x')' = x", fn: applyInvolution },
    { name: "Theorem 5: DeMorgan", fn: applyDeMorgan },
    { name: "Theorem 3: Involution — (x')' = x", fn: applyInvolution },
    { name: "Theorem 4: Associative", fn: applyAssociative },
    { name: "Postulate 4: Distributive — x(y+z) = xy + xz", fn: applyDistributive },
    { name: "Theorem 4: Associative", fn: applyAssociative },
    { name: "Postulate 5: Complement — x·x' = 0, x+x' = 1", fn: applyComplement },
    { name: "", fn: applyIdentityAndDominance }, // law name comes from the function itself
    { name: "Theorem 1: Idempotent — x+x = x, x·x = x", fn: applyIdempotent },
    { name: "Theorem 6: Absorption — x+xy = x", fn: applyAbsorption },
    { name: "Theorem 7: Consensus — AB+A'C+BC = AB+A'C", fn: applyConsensus },
  ];

  let maxPasses = 25;
  while (maxPasses-- > 0) {
    let anyChanged = false;
    for (const t of transforms) {
      const result = t.fn(current);
      if (result.changed) {
        current = result.node;
        // Always re-flatten
        const flat = applyAssociative(current);
        if (flat.changed) current = flat.node;

        // Determine the law name
        const lawName = t.name || (result as { law?: string }).law || "Simplification";
        recordStep(lawName);
        anyChanged = true;
      }
    }
    if (!anyChanged) break;
  }

  // Final: Quine-McCluskey for guaranteed minimum
  const qmResult = quineMcCluskey(minterms, vars.length, vars);
  const algebraicResult = nodeToString(current);

  let simplified: string;
  if (qmResult.replace(/\s/g, "").length < algebraicResult.replace(/\s/g, "").length) {
    simplified = qmResult;
    if (qmResult !== algebraicResult) {
      recordStep("Quine-McCluskey Minimization");
      // Override the expression for this step
      steps[steps.length - 1].expression = qmResult;
    }
  } else {
    simplified = algebraicResult;
  }

  // Final step: show minterms
  steps.push({
    law: "Minterms",
    expression: minterms.length > 0 ? `Σ(${minterms.join(", ")})` : "None (always 0)",
    detail: `${minterms.length} of ${1 << vars.length} rows are 1`,
  });

  return { original, simplified, variables: vars, truthTable, steps };
}
