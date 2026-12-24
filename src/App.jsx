import { useEffect, useRef, useState } from 'react';
import { Check, Link, Moon, NotebookPen, Sun, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { syncPad } from './sync';

const slug = (() => {
  try { return decodeURIComponent(location.pathname); } catch { return location.pathname; }
})();

const STATUS = {
  connecting: { label: 'Connecting…', dot: 'bg-amber-500' },
  connected: { label: 'Live', dot: 'bg-emerald-500' },
  reconnecting: { label: 'Reconnecting…', dot: 'bg-amber-500' },
};

const count = (n, word) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;

async function copy(text) {
  if (navigator.clipboard) return navigator.clipboard.writeText(text);
  // The clipboard API is missing on plain http://<ip>, so fall back to the old way.
  const el = Object.assign(document.createElement('textarea'), { value: text });
  document.body.append(el);
  el.select();
  const ok = document.execCommand('copy');
  el.remove();
  if (!ok) throw new Error('copy failed');
}

function CopyLink() {
  const [copied, setCopied] = useState(false);
  const onClick = async () => {
    try { await copy(location.href); } catch { return prompt('Copy this link', location.href); }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <Button variant="outline" size="sm" onClick={onClick}>
      {copied ? <Check /> : <Link />}
      <span aria-live="polite">{copied ? 'Copied' : 'Copy link'}</span>
    </Button>
  );
}

function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const label = dark ? 'Switch to light theme' : 'Switch to dark theme';
  const onClick = () => {
    document.documentElement.classList.toggle('dark', !dark);
    localStorage.theme = dark ? 'light' : 'dark';
    setDark(!dark);
  };
  return (
    <Tooltip>
      <TooltipTrigger render={<Button variant="ghost" size="icon-sm" aria-label={label} onClick={onClick} />}>
        {dark ? <Sun /> : <Moon />}
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  );
}

export default function App() {
  const pad = useRef(null);
  const [status, setStatus] = useState('connecting');
  const [online, setOnline] = useState(1);
  const [text, setText] = useState('');

  useEffect(() => {
    document.title = `${slug} · scratchpad`;
    syncPad(pad.current, { onStatus: setStatus, onOnline: setOnline, onText: setText });
  }, []);

  const { label, dot } = STATUS[status];
  return (
    <TooltipProvider>
      <div className="flex h-dvh flex-col">
        <header className="flex h-12 shrink-0 items-center gap-2 border-b px-4">
          <NotebookPen className="size-4 shrink-0" />
          <h1 className="hidden text-sm font-medium sm:block">scratchpad</h1>
          <span className="min-w-0 truncate font-mono text-sm text-muted-foreground" title={slug}>{slug}</span>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            {status === 'connected' && (
              <Badge variant="secondary"><Users />{online} online</Badge>
            )}
            <CopyLink />
            <ThemeToggle />
          </div>
        </header>

        {/* sync.js owns this textarea's value and disabled state, so React must not set them. */}
        <Textarea
          ref={el => { if (el && !pad.current) { pad.current = el; el.disabled = true; } }}
          aria-label="Shared text"
          placeholder="Start typing. Anyone on this link sees it live."
          spellCheck={false}
          className="field-sizing-fixed min-h-0 flex-1 resize-none rounded-none border-0 bg-transparent px-[max(1rem,calc(50%-28rem))] py-6 font-mono text-base leading-7 focus-visible:ring-0 md:text-[15px] dark:bg-transparent"
        />

        <footer className="flex h-8 shrink-0 items-center justify-between border-t px-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-2" role="status">
            <span className={cn('size-2 rounded-full', dot)} />{label}
          </span>
          <span className="tabular-nums">
            {count(text.trim() ? text.trim().split(/\s+/).length : 0, 'word')} · {count(text.length, 'character')}
          </span>
        </footer>
      </div>
    </TooltipProvider>
  );
}
