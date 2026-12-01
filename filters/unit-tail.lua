-- Unit pages: lift the closing "## Keep going" section out of the body into the `keep-going`
-- metadata field, so templates/page.html can draw it after the quiz (which the template adds).
-- Runs after the other filters, so the lifted blocks are already processed.

function Pandoc(doc)
  for i, block in ipairs(doc.blocks) do
    if block.t == "Header" and block.level == 2 and block.identifier == "keep-going" then
      local tail = pandoc.Blocks({})
      for j = i, #doc.blocks do tail:insert(doc.blocks[j]) end
      for _ = i, #doc.blocks do doc.blocks:remove(i) end
      doc.meta["keep-going"] = pandoc.MetaBlocks(tail)
      return doc
    end
  end
end
