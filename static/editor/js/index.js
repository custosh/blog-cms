const textarea = document.getElementById("editor");
const output = document.getElementById("renderedOutput");

function wrapSelection(tag, style = "") {
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const text = textarea.value;

  const selected = text.slice(start, end);
  if (!selected) return;

  const openTag = style ? `<${tag} style="${style}">` : `<${tag}>`;
  const closeTag = `</${tag}>`;

  const newText =
    text.slice(0, start) + openTag + selected + closeTag + text.slice(end);

  textarea.value = newText;
  renderPreview();
}

function renderPreview() {
  output.innerHTML = textarea.value
    .replace(/\n/g, "<br>")
    .replace(/</g, "&lt;")
    .replace(/&lt;(\/?(b|i|u|span)[^>]*)>/g, "<$1>");
}

function format(command, value = null) {
  if (["bold", "italic", "underline", "strikeThrough", "insertOrderedList", "insertUnorderedList", "foreColor", "backColor"].includes(command)) {
    document.execCommand(command, false, value);
    return;
  }

  const selection = window.getSelection();
  if (!selection.rangeCount) return;

  const range = selection.getRangeAt(0);
  const span = document.createElement("span");

  // translated translated translated translated translated, translated translated translated
  const classes = value.split(",").map(c => c.trim()).filter(c => c.length > 0);
  span.classList.add(...classes);

  span.appendChild(range.extractContents());
  range.insertNode(span);

  // translated translated translated translated
  selection.removeAllRanges();
  const newRange = document.createRange();
  newRange.setStartAfter(span);
  selection.addRange(newRange);
}

textarea.addEventListener("input", renderPreview);
renderPreview();

