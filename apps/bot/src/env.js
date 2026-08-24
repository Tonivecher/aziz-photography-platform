import { existsSync, readFileSync } from "node:fs";

function unquote(value) {
  if (value.length < 2) return value;

  const first = value[0];
  const last = value[value.length - 1];
  if ((first !== '"' && first !== "'") || last !== first) return value;

  const body = value.slice(1, -1);
  if (first === "'") return body;

  return body
    .replaceAll("\\n", "\n")
    .replaceAll("\\r", "\r")
    .replaceAll("\\t", "\t")
    .replaceAll('\\"', '"')
    .replaceAll("\\\\", "\\");
}

export function loadDotEnv(filePath = ".env", target = process.env) {
  if (!existsSync(filePath)) return target;

  const content = readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/u)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/u.exec(line);
    if (!match) continue;

    const [, key, rawValue] = match;
    if (target[key] !== undefined) continue;

    let value = rawValue.trim();
    if (!value.startsWith('"') && !value.startsWith("'")) {
      value = value.replace(/\s+#.*$/u, "").trim();
    }
    target[key] = unquote(value);
  }

  return target;
}
