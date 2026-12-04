-- 把「爸爸：…」「悠悠：…」这样的对话段包成带说话人标记的块，
-- 纯叙述的「（…）」段落标成旁白。样式在 styles.css 里（.d-dad / .d-kid / .d-note）。
--
--   <p>爸爸：悠悠，你知道世界杯吗？</p>
--     →  <div class="d d-dad"><p><span class="sp">爸爸</span>悠悠，你知道世界杯吗？</p></div>
--
-- 只影响 HTML/EPUB 的渲染，源文件里仍是普通的「爸爸：」开头段落。

local speakers = {
  { name = "爸爸", cls = "dad" },
  { name = "悠悠", cls = "kid" },
}

local function wrap(el, text, classes)
  local inlines = { pandoc.Span({ pandoc.Str(text) }, pandoc.Attr("", { "sp" })) }
  return pandoc.Div({ pandoc.Para(inlines) }, pandoc.Attr("", classes))
end

function Para(el)
  local first = el.content[1]
  if not first or first.t ~= "Str" then
    return nil
  end

  for _, s in ipairs(speakers) do
    local prefix = s.name .. "："
    if first.text:sub(1, #prefix) == prefix then
      local rest = first.text:sub(#prefix + 1)
      -- 冒号留在说话人标记里：网页版用它对齐，PDF/EPUB 里就是「爸爸：」原文
      local inlines = { pandoc.Span({ pandoc.Str(prefix) }, pandoc.Attr("", { "sp" })) }
      if rest ~= "" then
        table.insert(inlines, pandoc.Str(rest))
      end
      for i = 2, #el.content do
        table.insert(inlines, el.content[i])
      end
      return pandoc.Div({ pandoc.Para(inlines) }, pandoc.Attr("", { "d", "d-" .. s.cls }))
    end
  end

  -- 整段是括号旁白，例如「（一起看手机上搜到的答案）」
  local text = pandoc.utils.stringify(el)
  if text:sub(1, #"（") == "（" and text:sub(-#"）") == "）" then
    return pandoc.Div({ el }, pandoc.Attr("", { "d", "d-note" }))
  end

  return nil
end
