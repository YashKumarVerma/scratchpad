import { apply, diff, transform } from '../ot.js';

// Keeps a <textarea> in sync with everyone else on the same URL path.
export function syncPad(pad, { onStatus, onOnline, onText }) {
  let ws, rev = 0, inflight = false;
  let shadow = '';  // the text as the server last told us
  let known = '';   // the textarea content we last saw
  let pending = []; // local edits not yet confirmed; pending[0] may be in flight

  // Send local edits one at a time, waiting for each to be confirmed.
  function flush() {
    if (inflight || !pending.length || ws.readyState !== WebSocket.OPEN) return;
    inflight = true;
    ws.send(JSON.stringify({ rev, op: pending[0] }));
  }

  function onInput() {
    const op = diff(known, pad.value);
    known = pad.value;
    if (!op.del && !op.ins) return;
    onText(known);
    // Merge continuous typing into the last unsent edit.
    const last = pending.length > (inflight ? 1 : 0) && pending[pending.length - 1];
    if (last && op.pos >= last.pos && op.pos + op.del <= last.pos + last.ins.length)
      last.ins = apply(last.ins, { ...op, pos: op.pos - last.pos });
    else pending.push(op);
    flush();
  }

  // Rebase our unconfirmed edits on top of someone else's change.
  function applyRemote(op) {
    shadow = apply(shadow, op);
    pending = pending.map(p => {
      const rebased = transform(p, op);
      op = transform(op, p, true);
      return rebased;
    });
    render();
  }

  // Show server text + our unconfirmed edits, keeping the cursor in place.
  function render() {
    const next = pending.reduce(apply, shadow);
    if (next === known) return;
    const change = diff(known, next);
    const move = p => transform({ pos: p, del: 0, ins: '' }, change).pos;
    const { selectionStart, selectionEnd, scrollTop } = pad;
    pad.value = known = next;
    pad.setSelectionRange(move(selectionStart), move(selectionEnd));
    pad.scrollTop = scrollTop;
    onText(next);
  }

  function connect() {
    ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + location.pathname);
    ws.onmessage = e => {
      const msg = JSON.parse(e.data);
      if ('online' in msg) return onOnline(msg.online);
      if (msg.op) {
        if (msg.own) { shadow = apply(shadow, msg.op); pending.shift(); inflight = false; render(); }
        else applyRemote(msg.op);
      } else { // full text on (re)connect
        inflight = false;
        applyRemote(diff(shadow, msg.text));
        onStatus('connected');
        if (pad.disabled) { pad.disabled = false; pad.focus(); }
      }
      rev = msg.rev;
      flush();
    };
    ws.onclose = () => { onStatus('reconnecting'); setTimeout(connect, 1000); };
  }

  pad.addEventListener('input', onInput);
  connect();
}
