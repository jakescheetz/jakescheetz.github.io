-- Give every SVG image loading="lazy".
-- Why: an SVG figure can carry its own dark palette (a prefers-color-scheme media query inside
-- the file). Safari draws an SVG <img> that finishes loading while a stylesheet is still pending
-- in its light palette, on a dark page too, and never redraws it. A lazy image starts loading
-- after the first layout, so it follows the reader's setting. Chrome is fine either way.
-- An image that already has a `loading` attribute keeps it; other formats are left alone.
-- Images written as raw HTML are not seen by this filter.

function Image(img)
  local path = img.src:gsub("[?#].*$", ""):lower()
  if path:match("%.svg$") and not img.attributes.loading then
    img.attributes.loading = "lazy"
    return img
  end
end
