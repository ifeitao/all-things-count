// Typst 自定义模板
// 《万物皆有数：程序员爸爸的亲子逻辑手稿》

#set text(
  font: ("Songti SC", "Heiti SC"),
  size: 11pt,
  lang: "zh"
)

// 标题用黑体，与正文的霞鹜文楷拉开对比；行内代码用等宽
#show heading: set text(font: ("PingFang SC", "Heiti SC"))
#show raw: set text(font: ("Sarasa Mono SC", "Menlo"))

#set heading(numbering: "1.1")

#set page(
  paper: "a4",
  margin: (x: 2.5cm, y: 2.5cm),
  header: context {
    if counter(page).get().first() > 1 [
      #emph[万物皆有数]
      #h(1fr)
      #counter(page).display()
    ]
  }
)

// 侧边栏样式（家长小贴士）
#let margin-note(body) = {
  box(
    width: 100%,
    stroke: (left: 2pt + blue),
    fill: rgb("#f8f9fa"),
    inset: 10pt,
    [
      #text(weight: "bold", fill: blue)[💡 家长小贴士] \
      #body
    ]
  )
}

// 对话样式
#let dialogue(speaker, content) = {
  let color = if speaker == "爸爸" { green } else { gray }
  box(
    width: 100%,
    stroke: (left: 2pt + color),
    inset: (left: 10pt, y: 5pt),
    [#strong[#speaker]：#content]
  )
}
