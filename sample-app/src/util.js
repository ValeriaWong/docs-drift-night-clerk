export function formatGreeting(name) {
  return `Hello, ${name}!`;
}

export function parsePort(raw) {
  const n = Number.parseInt(raw ?? "3000", 10);
  return Number.isFinite(n) && n > 0 ? n : 3000;
}

export function slugify(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
