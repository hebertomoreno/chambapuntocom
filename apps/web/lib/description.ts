/**
 * Normalizes job descriptions from different sources into renderable HTML.
 *
 * Greenhouse: stores HTML with entity-encoded tags (&lt;div&gt; etc.)
 * Howdy:      stores plain text with nav noise at the top
 */

function unescapeHtml(str: string): string {
  return str
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ");
}

function stripScripts(html: string): string {
  return html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "");
}

function cleanHowdy(text: string): string {
  // Strip nav header — everything before "Summary" or the first real section
  const cutMarkers = ["\nSummary\n", "\nOverview\n", "\nKey responsibilities\n", "\nDesired Skills\n"];
  for (const marker of cutMarkers) {
    const idx = text.indexOf(marker);
    if (idx !== -1 && idx < 800) {
      text = text.slice(idx).trim();
      break;
    }
  }

  // Convert plain text to simple HTML paragraphs
  const lines = text.split("\n");
  let html = "";
  let inList = false;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      if (inList) { html += "</ul>"; inList = false; }
      continue;
    }
    // Treat lines that look like list items
    if (line.startsWith("•") || line.startsWith("-") || line.startsWith("·")) {
      if (!inList) { html += "<ul>"; inList = true; }
      html += `<li>${line.replace(/^[•\-·]\s*/, "")}</li>`;
    } else if (line === line.toUpperCase() && line.length < 60) {
      // ALL-CAPS short lines are section headers
      if (inList) { html += "</ul>"; inList = false; }
      html += `<h3>${line}</h3>`;
    } else {
      if (inList) { html += "</ul>"; inList = false; }
      html += `<p>${line}</p>`;
    }
  }
  if (inList) html += "</ul>";
  return html;
}

export function parseDescription(description: string, source: string): string {
  if (!description) return "";

  if (source === "howdy") {
    return cleanHowdy(description);
  }

  // Greenhouse / Lever / Ashby: HTML stored with entity encoding
  const unescaped = unescapeHtml(description);
  // If it now looks like HTML, strip scripts and return
  if (unescaped.includes("<") && unescaped.includes(">")) {
    return stripScripts(unescaped);
  }

  // Fallback: plain text
  return cleanHowdy(unescaped);
}
