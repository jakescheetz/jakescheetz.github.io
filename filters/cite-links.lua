-- Citations and the reference list. Runs after --citeproc with `link-citations`, which
-- renders each citation as a link to `#ref-<id>`.
--
-- Default: point in-text citations at the cited work itself instead of the reference list.
-- A single citation becomes one link, author names included; grouped citations keep one
-- link each. Entries without a URL or DOI keep linking to the list.
--
-- `citations: numbered` in the front matter: each citation becomes a small superscript
-- number, [1] or [2, 5], numbered by first appearance and linked to its entry in the
-- reference list, with the short reference (authors, year, title) as a tooltip. The list
-- is put in citation order and each entry shows its number; entries keep their own link
-- to the source.
--
-- Every page: a reference list longer than FOLD_AFTER entries shows the first ones and
-- folds the rest into a <details>. assets/site.js opens the fold when a link targets an
-- entry inside it.

local stringify = pandoc.utils.stringify
local FOLD_AFTER = 3

local function link_to_sources(doc)
  local urls = {}
  for _, ref in ipairs(pandoc.utils.references(doc)) do
    if ref.url then
      urls[ref.id] = pandoc.utils.stringify(ref.url)
    elseif ref.doi then
      urls[ref.id] = "https://doi.org/" .. pandoc.utils.stringify(ref.doi)
    end
  end

  return doc:walk({
    Cite = function(cite)
      local single = #cite.citations == 1 and urls[cite.citations[1].id]
      if single then
        local text = cite.content:walk({ Link = function(link) return link.content end })
        cite.content = { pandoc.Link(text, single) }
        return cite
      end
      return cite:walk({
        Link = function(link)
          local id = link.target:match("^#ref%-(.+)$")
          if id and urls[id] then
            link.target = urls[id]
          end
          return link
        end,
      })
    end,
  })
end

-- "Eldan", "Eldan and Li", "Brown et al."; nil when the entry has no person names.
local function short_names(ref)
  local people = ref.author or ref.editor
  if not people then return nil end
  local names, others = {}, false
  for _, person in ipairs(people) do
    local literal = person.literal and stringify(person.literal)
    if literal == "others" then
      others = true
    elseif person.family then
      local particle = person["non-dropping-particle"]
      names[#names + 1] = (particle and stringify(particle) .. " " or "") .. stringify(person.family)
    elseif literal then
      names[#names + 1] = literal
    end
  end
  if #names == 0 then return nil end
  if others or #names >= 3 then return names[1] .. " et al." end
  if #names == 2 then return names[1] .. " and " .. names[2] end
  return names[1]
end

local function year(ref)
  local parts = ref.issued and ref.issued["date-parts"]
  return parts and parts[1] and parts[1][1] and stringify(parts[1][1]) or "n.d."
end

local function number_citations(doc)
  local refs = {}
  for _, ref in ipairs(pandoc.utils.references(doc)) do
    local names = short_names(ref)
    local title = ref.title and stringify(ref.title) or ref.id
    refs[ref.id] = {
      names = names,
      label = names or (ref["title-short"] and stringify(ref["title-short"])) or title,
      tooltip = (names and names .. " (" .. year(ref) .. "). " or year(ref) .. ". ") .. title,
    }
  end

  -- Number sources in reading order (top-down, so a footnote counts where it is anchored).
  local numbers, count = {}, 0
  doc:walk({
    traverse = "topdown",
    Cite = function(cite)
      for _, citation in ipairs(cite.citations) do
        if refs[citation.id] and not numbers[citation.id] then
          count = count + 1
          numbers[citation.id] = count
        end
      end
    end,
  })

  local function numbered(cite)
    for _, citation in ipairs(cite.citations) do
      if not numbers[citation.id] then return false end
    end
    return true
  end

  -- A superscript sits right against the word before it: drop the space in "text [@key]".
  -- Then glue the word before, the number and any punctuation right after it into one
  -- unbreakable span, so a line can never start with the "." of "models[4]." or the [4].
  local TRAILING = "^[%.,;:%)%]%?!\"'\226\128\153\226\128\157]+" -- also ’ and ” (UTF-8)
  doc = doc:walk({
    Inlines = function(inlines)
      local out = pandoc.Inlines({})
      local i = 1
      while i <= #inlines do
        local el = inlines[i]
        if el.t == "Cite" and numbered(el) then
          local glued = pandoc.Inlines({})
          local previous = out[#out]
          if el.citations[1].mode ~= "AuthorInText" and previous
              and (previous.t == "Space" or previous.t == "SoftBreak") then
            out:remove(#out)
            previous = out[#out]
          end
          if el.citations[1].mode ~= "AuthorInText" and previous and previous.t ~= "Space"
              and previous.t ~= "SoftBreak" and previous.t ~= "LineBreak" then
            glued:insert(out:remove(#out))
          end
          glued:insert(el)
          local after = inlines[i + 1]
          local rest = nil
          if after and after.t == "Str" then
            local marks = after.text:match(TRAILING)
            if marks then
              glued:insert(pandoc.Str(marks))
              local tail = after.text:sub(#marks + 1)
              rest = tail ~= "" and pandoc.Str(tail) or false
            end
          end
          out:insert(pandoc.Span(glued, { class = "cite-nowrap" }))
          if rest ~= nil then
            if rest then out:insert(rest) end
            i = i + 1
          end
        else
          out:insert(el)
        end
        i = i + 1
      end
      return out
    end,
  })

  doc = doc:walk({
    Cite = function(cite)
      if not numbered(cite) then return nil end
      local first = cite.citations[1]
      local inner = pandoc.Inlines({ pandoc.Str("[") })
      for i, citation in ipairs(cite.citations) do
        if i > 1 then inner:extend({ pandoc.Str(","), pandoc.Space() }) end
        if #citation.prefix > 0 then
          inner:extend(citation.prefix)
          inner:insert(pandoc.Space())
        end
        local ref = refs[citation.id]
        inner:insert(pandoc.Link(tostring(numbers[citation.id]), "#ref-" .. citation.id, ref.tooltip))
        if #citation.suffix > 0 then
          if citation.suffix[1].t ~= "Space" and not stringify(citation.suffix[1]):match("^[,;.]") then
            inner:insert(pandoc.Space())
          end
          inner:extend(citation.suffix)
        end
      end
      inner:insert(pandoc.Str("]"))
      local content = pandoc.Inlines({})
      if first.mode == "AuthorInText" then
        content:insert(pandoc.Str(refs[first.id].label))
      end
      content:insert(pandoc.RawInline("html", '<sup class="cite-num">'))
      content:extend(inner)
      content:insert(pandoc.RawInline("html", "</sup>"))
      cite.content = content
      return cite
    end,
    Div = function(div)
      if div.identifier ~= "refs" then return nil end
      local cited, rest = {}, {}
      for _, entry in ipairs(div.content) do
        local id = entry.t == "Div" and entry.identifier:match("^ref%-(.+)$")
        local n = id and numbers[id]
        if n then
          local label = pandoc.Span({ pandoc.Str("[" .. n .. "]") }, { class = "ref-num" })
          local block = entry.content[1]
          if block and (block.t == "Plain" or block.t == "Para") then
            block.content:insert(1, pandoc.Space())
            block.content:insert(1, label)
          else
            entry.content:insert(1, pandoc.Plain({ label }))
          end
          cited[n] = entry
        else
          rest[#rest + 1] = entry
        end
      end
      local ordered = {}
      for n = 1, count do
        if cited[n] then ordered[#ordered + 1] = cited[n] end
      end
      for _, entry in ipairs(rest) do ordered[#ordered + 1] = entry end
      div.content = ordered
      div.classes:insert("numbered")
      return div
    end,
  })
  return doc
end

local function fold_references(doc)
  return doc:walk({
    Div = function(div)
      if div.identifier ~= "refs" then return nil end
      local total = 0
      for _, entry in ipairs(div.content) do
        if entry.t == "Div" and entry.classes:includes("csl-entry") then total = total + 1 end
      end
      if total <= FOLD_AFTER then return nil end
      local content, seen = {}, 0
      for _, entry in ipairs(div.content) do
        if entry.t == "Div" and entry.classes:includes("csl-entry") then
          seen = seen + 1
          if seen == FOLD_AFTER + 1 then
            content[#content + 1] = pandoc.RawBlock("html",
              '<details class="refs-more">\n<summary><span class="refs-closed">Show all ' .. total
              .. ' references</span><span class="refs-open">Show the first ' .. FOLD_AFTER
              .. " only</span></summary>")
          end
        end
        content[#content + 1] = entry
      end
      content[#content + 1] = pandoc.RawBlock("html", "</details>")
      div.content = content
      return div
    end,
  })
end

function Pandoc(doc)
  local mode = doc.meta.citations and stringify(doc.meta.citations)
  if mode == "numbered" then
    doc = number_citations(doc)
  else
    doc = link_to_sources(doc)
  end
  return fold_references(doc)
end
