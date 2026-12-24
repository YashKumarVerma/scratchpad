// An op replaces `del` characters at `pos` with `ins`.
// These functions run on the server and are also inlined into index.html.

function apply(text, op) {
  return text.slice(0, op.pos) + op.ins + text.slice(op.pos + op.del);
}

function diff(a, b) {
  const min = Math.min(a.length, b.length);
  let s = 0, e = 0;
  while (s < min && a[s] === b[s]) s++;
  while (e < min - s && a[a.length - 1 - e] === b[b.length - 1 - e]) e++;
  return { pos: s, del: a.length - s - e, ins: b.slice(s, b.length - e) };
}

// Rewrite op `a` so it still makes sense after `b` has been applied.
// When both insert at the same spot, `a` goes first unless `after` is set.
function transform(a, b, after) {
  const bEnd = b.pos + b.del, shift = b.ins.length - b.del;
  const aEnd = a.pos + a.del;
  const before = a.del || after ? a.pos < b.pos : a.pos <= b.pos;
  const start = before ? a.pos : a.pos >= bEnd ? a.pos + shift : b.pos + b.ins.length;
  const end = aEnd <= b.pos ? aEnd : aEnd >= bEnd ? aEnd + shift : b.pos;
  return { pos: start, del: a.del ? Math.max(0, end - start) : 0, ins: a.ins };
}

module.exports = { apply, diff, transform };
