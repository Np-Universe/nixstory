import { useRef } from "react";

// Pecah konten jadi paragraf + offset karakter asli di `content`.
// Offset ini yang dipakai sebagai koordinat revisi (server splice di rentang yang sama).
function paragraphsOf(content) {
  const src = String(content || "");
  const out = [];
  const re = /\n\s*\n/g;
  let last = 0;
  let m;
  const push = (from, to) => {
    const raw = src.slice(from, to);
    const lead = raw.length - raw.trimStart().length;
    const text = raw.trim();
    if (text) out.push({ start: from + lead, end: from + lead + text.length, text });
  };
  while ((m = re.exec(src)) !== null) {
    push(last, m.index);
    last = m.index + m[0].length;
  }
  push(last, src.length);
  return out;
}

// Tampilan seleksi: paragraf polos (tanpa markdown) supaya textContent paragraf = teks asli,
// sehingga offset DOM bisa dipetakan persis ke offset di `content`. Rentang terpilih
// disorot kuning. onSelect dipanggil saat user selesai menyeleksi.
export default function SelectableStory({ content = "", selection = null, onSelect, fontSize, fontFamily, className = "" }) {
  const ref = useRef(null);
  const paras = paragraphsOf(content);

  // Offset absolut (dalam `content`) dari sebuah node + offset di dalamnya.
  const absOffset = (node, offset) => {
    if (!node) return null;
    const el = node.nodeType === 3 ? node.parentElement : node;
    const p = el?.closest?.("[data-para]");
    if (!p) return null;
    const para = paras[Number(p.getAttribute("data-para"))];
    if (!para) return null;
    let before = 0;
    const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode()) !== null) {
      if (n === node) return para.start + before + offset;
      before += n.textContent.length;
    }
    return para.start + Math.min(offset, para.text.length);
  };

  const handle = () => {
    const s = window.getSelection();
    if (!s || s.rangeCount === 0 || s.isCollapsed) return;
    const range = s.getRangeAt(0);
    if (!ref.current || !ref.current.contains(range.commonAncestorContainer)) return;
    const a = absOffset(range.startContainer, range.startOffset);
    const b = absOffset(range.endContainer, range.endOffset);
    if (a == null || b == null) return;
    const start = Math.min(a, b);
    const end = Math.max(a, b);
    if (end - start < 2) return;
    onSelect?.({ start, end, quote: content.slice(start, end) });
  };

  return (
    <div
      ref={ref}
      onMouseUp={handle}
      onTouchEnd={handle}
      onKeyUp={handle}
      className={`prose-story page-box min-h-0 flex-1 overflow-y-auto ${className}`}
      style={{ fontSize, fontFamily }}
    >
      {paras.map((para, i) => {
        let before = para.text;
        let middle = "";
        let after = "";
        if (selection && selection.end > para.start && selection.start < para.end) {
          const s0 = Math.max(selection.start, para.start) - para.start;
          const e0 = Math.min(selection.end, para.end) - para.start;
          before = para.text.slice(0, s0);
          middle = para.text.slice(s0, e0);
          after = para.text.slice(e0);
        }
        return (
          <p key={i} data-para={i} className="whitespace-pre-wrap">
            {before}
            {middle ? <mark className="bg-comic-yellow text-comic-ink">{middle}</mark> : null}
            {after}
          </p>
        );
      })}
    </div>
  );
}