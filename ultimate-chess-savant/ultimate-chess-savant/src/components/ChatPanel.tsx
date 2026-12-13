import { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import type { ChatMessage } from '../types';
import { Avatar } from './PlayerCard';

export function ChatPanel({
  messages, onSend, canSend,
}: {
  messages: ChatMessage[];
  onSend: (text: string) => void;
  canSend: boolean;
}) {
  const [text, setText] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [messages.length]);

  const send = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    onSend(trimmed);
    setText('');
  };

  const quick = ['Good luck!', 'Good game!', 'Nice move!', 'Oops!'];
  return (
    <div>
      <div ref={ref} style={{ height: 170, overflow: 'auto', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 7 }}>
        {messages.length === 0 && <div className="muted small" style={{ textAlign: 'center', marginTop: 40 }}>Say hello 👋</div>}
        {messages.map((m, i) => (
          <div key={i} className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
            {m.system ? (
              <div className="tiny faint" style={{ fontStyle: 'italic', padding: '2px 0' }}>{m.text}</div>
            ) : (
              <>
                <Avatar name={m.username || '?'} size={22} />
                <div style={{ minWidth: 0 }}>
                  <div className="tiny" style={{ fontWeight: 700, color: 'var(--muted)' }}>{m.username}</div>
                  <div style={{ fontSize: 13, wordBreak: 'break-word' }}>{m.text}</div>
                </div>
              </>
            )}
          </div>
        ))}
      </div>
      <div style={{ padding: '8px 10px', borderTop: '1px solid var(--border)' }}>
        <div className="row" style={{ gap: 6, marginBottom: 6, overflowX: 'auto' }}>
          {quick.map((q) => (
            <button key={q} className="btn btn-sm" style={{ padding: '3px 8px', fontSize: 11 }} onClick={() => onSend(q)} disabled={!canSend}>{q}</button>
          ))}
        </div>
        <div className="row" style={{ gap: 6 }}>
          <input
            className="input"
            placeholder={canSend ? 'Type a message…' : 'Sign in to chat'}
            value={text}
            disabled={!canSend}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') send(); }}
            maxLength={300}
            style={{ padding: '8px 10px', fontSize: 13 }}
          />
          <button className="btn btn-primary btn-icon" onClick={send} disabled={!canSend || !text.trim()} title="Send">
            <Send size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
