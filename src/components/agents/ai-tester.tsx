'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Info,
  Loader2,
  RotateCcw,
  Send,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

interface TestResult {
  question: string;
  answer: string;
  handoff: boolean;
  sources: string[];
}

type TestStatus = 'covered' | 'notCovered' | 'noSources';

export function AiTester({ onGoToSetup }: { onGoToSetup?: () => void }) {
  const t = useTranslations('Agents.testing');
  const [input, setInput] = useState('');
  const [results, setResults] = useState<TestResult[]>([]);
  const [sending, setSending] = useState(false);

  const ask = async (question: string) => {
    const text = question.trim();
    if (!text || sending) return;

    setSending(true);
    try {
      const res = await fetch('/api/ai/playground', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: [{ role: 'user', content: text }] }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(
          data.code === 'ai_not_configured'
            ? t('notConfigured')
            : data.error ?? t('noReply'),
        );
        return;
      }
      setResults((prev) => [
        {
          question: text,
          answer:
            typeof data.reply === 'string' && data.reply.trim()
              ? data.reply
              : t('emptyAnswer'),
          handoff: Boolean(data.handoff),
          sources: Array.isArray(data.sources) ? data.sources : [],
        },
        ...prev,
      ]);
      setInput('');
    } catch {
      toast.error(t('unreachable'));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex h-[60vh] min-h-[420px] flex-col rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-primary" />
          <span className="text-sm font-medium text-foreground">{t('title')}</span>
          <span className="text-xs text-muted-foreground">{t('subtitle')}</span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setResults([])}
          disabled={results.length === 0 || sending}
          className="text-muted-foreground"
        >
          <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> {t('reset')}
        </Button>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-border px-4 py-3">
        {(t.raw('samples') as string[]).map((sample) => (
          <Button
            key={sample}
            variant="outline"
            size="sm"
            disabled={sending}
            onClick={() => void ask(sample)}
            className="h-7 text-xs"
          >
            {sample}
          </Button>
        ))}
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {results.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center text-center text-sm text-muted-foreground">
            <Bot className="mb-2 h-8 w-8 text-muted-foreground/60" />
            <p>{t('emptyTitle')}</p>
            <p className="mt-1 text-xs">{t('emptyDesc')}</p>
            {onGoToSetup && (
              <Button
                variant="link"
                size="sm"
                onClick={onGoToSetup}
                className="mt-1 h-auto p-0 text-xs"
              >
                {t('goToSetup')}
              </Button>
            )}
          </div>
        )}

        {results.map((result, i) => {
          const status: TestStatus =
            result.sources.length === 0
              ? 'noSources'
              : result.handoff
                ? 'notCovered'
                : 'covered';
          return (
            <div key={`${result.question}-${i}`} className="rounded-xl border border-border bg-muted/30 p-3">
              <p className="text-sm font-medium text-foreground">{result.question}</p>
              <div className="mt-2 flex items-start gap-2">
                <Bot className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <p className="whitespace-pre-wrap text-sm text-foreground">{result.answer}</p>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs',
                    status === 'covered' &&
                      'border-emerald-500/30 bg-emerald-500/10 text-emerald-500',
                    status === 'notCovered' &&
                      'border-amber-500/30 bg-amber-500/10 text-amber-500',
                    status === 'noSources' &&
                      'border-muted-foreground/30 bg-muted text-muted-foreground',
                  )}
                >
                  {status === 'covered' ? (
                    <CheckCircle2 className="h-3 w-3" />
                  ) : status === 'notCovered' ? (
                    <AlertTriangle className="h-3 w-3" />
                  ) : (
                    <Info className="h-3 w-3" />
                  )}
                  {t(`status${status[0].toUpperCase()}${status.slice(1)}`)}
                </span>
                {result.sources.length > 0 && (
                  <details className="text-xs text-muted-foreground">
                    <summary className="cursor-pointer">
                      {t('sources', { count: result.sources.length })}
                    </summary>
                    <div className="mt-2 space-y-2">
                      {result.sources.map((source, j) => (
                        <p
                          key={j}
                          className="whitespace-pre-wrap rounded-md border border-border bg-background p-2"
                        >
                          {source}
                        </p>
                      ))}
                    </div>
                  </details>
                )}
              </div>
            </div>
          );
        })}

        {sending && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Bot className="h-5 w-5 text-primary" />
            <Loader2 className="h-4 w-4 animate-spin" /> {t('thinking')}
          </div>
        )}
      </div>

      <div className="flex items-end gap-2 border-t border-border p-3">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void ask(input);
            }
          }}
          placeholder={t('placeholder')}
          rows={1}
          className="flex-1 resize-none rounded-xl border border-border bg-muted px-4 py-2.5 text-sm text-foreground placeholder-muted-foreground outline-none focus:border-primary/50"
        />
        <Button
          size="sm"
          onClick={() => void ask(input)}
          disabled={!input.trim() || sending}
          className="h-9 w-9 shrink-0 p-0"
        >
          {sending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
        </Button>
      </div>
    </div>
  );
}
