function Image(el)
  -- Check if the image source ends with .excalidraw
  if el.src and el.src:match("%.excalidraw$") then
    -- Get the full filename without extension (e.g., "01-world-cup-02")
    local filename = el.src:match("([^/]+)%.excalidraw$")
    if not filename then return end
    
    -- Extract slug by removing the trailing "-NN" suffix
    -- e.g., "01-world-cup-02" -> "01-world-cup"
    local slug = filename:match("^(.+)%-[0-9]+$")
    
    if slug then
      -- Use absolute path from project root, now with .png extension
      local new_src = "/built_assets/" .. slug .. "/" .. filename .. ".png"
      el.src = new_src
      return el
    end
  end
end
