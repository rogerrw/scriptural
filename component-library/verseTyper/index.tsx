'use client';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Asterisk } from 'lucide-react';
import { Input } from '../input';
import { Toggle } from '../toggle';
import { Card } from '../card';
import { Progress } from '../progress';
import { ScrollArea } from '../scroll-area';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../tooltip';
import { cn } from '@/lib/utils';
import { updatePunctuationRequired } from '@/actions/punctuation';
import {
  applyKeystroke,
  charMatches,
  fillPendingPunctuation,
  passageTokens,
  startAttempt,
  wordsHiddenLabel,
  type Attempt,
  type Difficulty,
  type FinishedAttempt,
  type Keystroke,
  type PassageToken,
  type RejectedWord,
} from '@/lib/typing';

type VerseTyperProps = {
  verseText: string;
  reference: string;
  translation: string;
  queuePosition: number;
  queueTotal: number;
  difficulty: Difficulty;
  hideOffset: number;
  punctuationRequired: boolean;
  onComplete?: (attempt: FinishedAttempt) => void;
};

function wordCut(typed: string): number {
  let index = typed.length;
  while (index > 0 && typed[index - 1] === ' ') {
    index -= 1;
  }
  while (index > 0 && typed[index - 1] !== ' ') {
    index -= 1;
  }
  return index;
}

function keystrokesFromInput(
  event: InputEvent,
  typed: string,
  t: number,
): readonly Keystroke[] | 'blocked' {
  if (event.inputType === 'insertText' || event.inputType === 'insertCompositionText') {
    const data = event.data ?? '';
    if (data.length === 0) {
      return 'blocked';
    }
    return [...data].map((char) => ({ kind: 'insert' as const, char, t }));
  }
  if (event.inputType === 'deleteContentBackward') {
    return typed.length === 0 ? [] : [{ kind: 'delete', t }];
  }
  if (event.inputType === 'deleteWordBackward') {
    const cut = wordCut(typed);
    return Array.from({ length: typed.length - cut }, () => ({ kind: 'delete' as const, t }));
  }
  return 'blocked';
}

function Glyph({
  reference,
  typedChar,
  hidden,
  restRejected,
}: {
  reference: string;
  typedChar?: string;
  hidden: boolean;
  restRejected: boolean;
}) {
  if (typedChar === undefined) {
    if (hidden || reference === ' ') {
      return null;
    }
    return (
      <span
        className={
          restRejected
            ? 'text-destructive opacity-80 dark:text-red-400'
            : 'text-foreground opacity-50 dark:text-gray-300'
        }
      >
        {reference}
      </span>
    );
  }
  if (reference !== ' ' && charMatches(typedChar, reference)) {
    return <span className="text-foreground dark:text-white">{reference}</span>;
  }
  if (reference === ' ' && typedChar === ' ') {
    return null;
  }
  return <span className="text-destructive line-through dark:text-red-400">{typedChar}</span>;
}

function bindSlot(
  slots: React.MutableRefObject<Map<number, HTMLElement>>,
  index: number,
): (node: HTMLElement | null) => void {
  return (node) => {
    if (node) {
      slots.current.set(index, node);
      return;
    }
    slots.current.delete(index);
  };
}

function wordRejected(
  tokenStart: number,
  tokenEnd: number,
  rejected: RejectedWord | null,
): boolean {
  return rejected !== null && rejected.start === tokenStart && rejected.end === tokenEnd;
}

function hiddenWordStarts(
  verseText: string,
  difficulty: Difficulty,
  hideOffset: number,
): Set<number> {
  const starts = new Set<number>();
  for (const token of passageTokens(verseText, difficulty, hideOffset)) {
    if (token.kind === 'word' && token.hidden) {
      starts.add(token.start);
    }
  }
  return starts;
}

type TokenGroup = {
  key: string;
  word: Extract<PassageToken, { kind: 'word' }> | null;
  space: Extract<PassageToken, { kind: 'space' }> | null;
};

function tokenGroups(tokens: readonly PassageToken[]): TokenGroup[] {
  const groups: TokenGroup[] = [];
  for (const token of tokens) {
    if (token.kind === 'word') {
      groups.push({ key: String(token.start), word: token, space: null });
      continue;
    }
    const previous = groups[groups.length - 1];
    if (previous?.word && !previous.space) {
      previous.space = token;
      continue;
    }
    groups.push({ key: `space-${token.start}`, word: null, space: token });
  }
  return groups;
}

function Passage({
  verseText,
  typed,
  difficulty,
  hideOffset,
  revealed,
  rejectedWord,
  focused,
  slots,
}: {
  verseText: string;
  typed: string;
  difficulty: Difficulty;
  hideOffset: number;
  revealed: boolean;
  rejectedWord: RejectedWord | null;
  focused: boolean;
  slots: React.MutableRefObject<Map<number, HTMLElement>>;
}) {
  const groups = tokenGroups(passageTokens(verseText, revealed ? 0 : difficulty, hideOffset));
  const revealedStarts = revealed ? hiddenWordStarts(verseText, difficulty, hideOffset) : null;
  const tierFive = difficulty === 5 && !revealed;
  const finished = typed.length >= verseText.length;

  if (tierFive) {
    return (
      <div
        className={cn(
          'flex flex-wrap gap-x-0 border-b',
          finished
            ? 'border-transparent'
            : focused
              ? 'border-foreground/40 dark:border-gray-500'
              : 'border-border dark:border-gray-700',
        )}
      >
        {groups.map((group) => (
          <span key={group.key} className="inline-flex">
            {group.word ? (
              <TierFiveToken
                token={group.word}
                verseText={verseText}
                typed={typed}
                rejectedWord={rejectedWord}
                slots={slots}
              />
            ) : null}
            {group.space ? (
              <TierFiveToken
                token={group.space}
                verseText={verseText}
                typed={typed}
                rejectedWord={rejectedWord}
                slots={slots}
              />
            ) : null}
          </span>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap justify-start gap-x-0 gap-y-5 md:gap-y-6">
      {groups.map((group) => (
        <span key={group.key} className="inline-flex">
          {group.word ? (
            <StageToken
              token={group.word}
              typed={typed}
              rejectedWord={rejectedWord}
              focused={focused}
              slots={slots}
              appear={revealedStarts?.has(group.word.start) ?? false}
            />
          ) : null}
          {group.space ? (
            <StageToken
              token={group.space}
              typed={typed}
              rejectedWord={rejectedWord}
              focused={focused}
              slots={slots}
            />
          ) : null}
        </span>
      ))}
    </div>
  );
}

function StageToken({
  token,
  typed,
  rejectedWord,
  focused,
  slots,
  appear = false,
}: {
  token: PassageToken;
  typed: string;
  rejectedWord: RejectedWord | null;
  focused: boolean;
  slots: React.MutableRefObject<Map<number, HTMLElement>>;
  appear?: boolean;
}) {
  if (token.kind === 'space') {
    const typedChar = token.start < typed.length ? typed[token.start] : undefined;
    return (
      <span ref={bindSlot(slots, token.start)} className="relative inline-block w-[1ch]">
        <Glyph reference=" " typedChar={typedChar} hidden={false} restRejected={false} />
      </span>
    );
  }

  const end = token.start + token.text.length;
  const rejected = wordRejected(token.start, end, rejectedWord);
  const caretInWord = typed.length >= token.start && typed.length < end;
  const complete = typed.length >= end;
  const typedCount = Math.max(0, Math.min(token.text.length, typed.length - token.start));

  if (token.hidden) {
    return (
      <span
        className={cn(
          'relative inline-flex items-end border-b',
          rejected && 'rounded-sm border-b-2 border-red-400 bg-red-500/15',
          !rejected && complete && 'border-transparent',
          !rejected &&
            !complete &&
            focused &&
            caretInWord &&
            'border-foreground/40 dark:border-gray-500',
          !rejected &&
            !complete &&
            (!focused || !caretInWord) &&
            'border-border dark:border-gray-700',
        )}
      >
        {[...token.text.slice(0, typedCount)].map((reference, offset) => {
          const index = token.start + offset;
          return (
            <span key={index}>
              <Glyph reference={reference} typedChar={typed[index]} hidden restRejected={false} />
            </span>
          );
        })}
        {typedCount < token.text.length ? (
          <span
            ref={bindSlot(slots, token.start + typedCount)}
            className="inline-block h-[1lh] w-8"
          />
        ) : null}
      </span>
    );
  }

  return (
    <span
      className={cn(
        'relative inline-flex',
        appear && 'duration-500 animate-in fade-in motion-reduce:animate-none',
        rejected && 'rounded-sm border-b-2 border-red-400 bg-red-500/15',
      )}
    >
      {[...token.text].map((reference, offset) => {
        const index = token.start + offset;
        const typedChar = index < typed.length ? typed[index] : undefined;
        return (
          <span key={index} ref={bindSlot(slots, index)} className="relative">
            <Glyph
              reference={reference}
              typedChar={typedChar}
              hidden={false}
              restRejected={rejected && typedChar === undefined}
            />
          </span>
        );
      })}
    </span>
  );
}

function TierFiveToken({
  token,
  verseText,
  typed,
  rejectedWord,
  slots,
}: {
  token: PassageToken;
  verseText: string;
  typed: string;
  rejectedWord: RejectedWord | null;
  slots: React.MutableRefObject<Map<number, HTMLElement>>;
}) {
  if (token.kind === 'space') {
    if (token.start > typed.length) {
      return null;
    }
    const typedChar = token.start < typed.length ? typed[token.start] : undefined;
    return (
      <span ref={bindSlot(slots, token.start)} className="relative inline-block w-[1ch]">
        <Glyph reference=" " typedChar={typedChar} hidden={false} restRejected={false} />
      </span>
    );
  }

  const end = token.start + token.text.length;
  const rejected = wordRejected(token.start, end, rejectedWord);
  const typedCount = Math.max(0, Math.min(token.text.length, typed.length - token.start));
  const caretHere =
    typed.length >= token.start && typed.length <= end && typed.length < verseText.length;
  if (typedCount === 0 && !caretHere) {
    return null;
  }

  return (
    <span
      className={cn(
        'inline-flex',
        rejected && 'rounded-sm border-b-2 border-red-400 bg-red-500/15',
      )}
    >
      {[...token.text.slice(0, typedCount)].map((reference, offset) => {
        const index = token.start + offset;
        return (
          <span key={index}>
            <Glyph reference={reference} typedChar={typed[index]} hidden restRejected={false} />
          </span>
        );
      })}
      {caretHere && typed.length < end ? (
        <span ref={bindSlot(slots, typed.length)} className="inline-block h-[1lh] w-0" />
      ) : null}
    </span>
  );
}

function scrollCaretIntoBand(slot: HTMLElement) {
  const viewport = slot.closest('[data-radix-scroll-area-viewport]');
  if (!(viewport instanceof HTMLElement) || viewport.scrollHeight <= viewport.clientHeight) {
    return;
  }
  const slotBox = slot.getBoundingClientRect();
  const parentBox = viewport.getBoundingClientRect();
  const bandTop = parentBox.top + viewport.clientHeight * 0.25;
  const bandBottom = parentBox.top + viewport.clientHeight * 0.75;
  if (slotBox.top >= bandTop && slotBox.bottom <= bandBottom) {
    return;
  }
  const top = viewport.scrollTop + (slotBox.top - parentBox.top) - viewport.clientHeight * 0.475;
  viewport.scrollTo({ top, behavior: 'auto' });
}

export function VerseTypedText({
  verseText,
  typed,
  onClick,
}: {
  verseText: string;
  typed: string;
  onClick?: () => void;
}) {
  const slots = useRef(new Map<number, HTMLElement>());
  return (
    <div
      id="verse-display"
      className="font-mono text-lg leading-relaxed md:text-xl"
      onClick={onClick}
    >
      <Passage
        verseText={verseText}
        typed={typed}
        difficulty={0}
        hideOffset={0}
        revealed
        rejectedWord={null}
        focused={false}
        slots={slots}
      />
    </div>
  );
}

const metaClass = 'font-mono text-sm text-muted-foreground dark:text-gray-400';

function formatClock(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

const VerseTyper = ({
  verseText,
  reference,
  translation,
  queuePosition,
  queueTotal,
  difficulty,
  hideOffset,
  punctuationRequired,
  onComplete,
}: VerseTyperProps) => {
  const [attempt, setAttempt] = useState<Attempt>(() => startAttempt(verseText));
  const [focused, setFocused] = useState(true);
  const [inView, setInView] = useState(true);
  const [overflows, setOverflows] = useState(false);
  const [punctuationOn, setPunctuationOn] = useState(punctuationRequired);
  const [seenRequired, setSeenRequired] = useState(punctuationRequired);
  if (punctuationRequired !== seenRequired) {
    setSeenRequired(punctuationRequired);
    setPunctuationOn(punctuationRequired);
  }
  const [revealed, setRevealed] = useState(false);
  const [caretIdle, setCaretIdle] = useState(false);
  const [timerStart] = useState(() => Date.now());
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const caretRef = useRef<HTMLSpanElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const passageRef = useRef<HTMLDivElement>(null);
  const slots = useRef(new Map<number, HTMLElement>());
  const lineTop = useRef<number | null>(null);
  const onCompleteRef = useRef(onComplete);
  const finishedRef = useRef(false);
  const originRef = useRef<number | null>(null);
  const punctuationRef = useRef(punctuationOn);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    punctuationRef.current = punctuationOn;
  }, [punctuationOn]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - timerStart) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerStart]);

  useEffect(() => {
    const card = cardRef.current;
    if (!card) {
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      setInView(entry.isIntersecting);
    });
    observer.observe(card);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const card = cardRef.current;
    if (!card) {
      return;
    }
    const measure = () => {
      setOverflows(card.getBoundingClientRect().height > window.innerHeight);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(card);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [verseText, attempt.typed, revealed]);

  useEffect(() => {
    if (!focused) {
      return;
    }
    const id = window.setTimeout(() => setCaretIdle(true), 500);
    return () => {
      window.clearTimeout(id);
      setCaretIdle(false);
    };
  }, [attempt.typed, attempt.rejectedWord, focused]);

  useLayoutEffect(() => {
    const caret = caretRef.current;
    if (!caret) {
      return;
    }
    if (!focused || attempt.status !== 'typing') {
      caret.style.visibility = 'hidden';
      return;
    }
    const root = passageRef.current;
    const slot = slots.current.get(attempt.typed.length);
    if (!root || !slot) {
      caret.style.visibility = 'hidden';
      return;
    }
    const rootBox = root.getBoundingClientRect();
    const slotBox = slot.getBoundingClientRect();
    const y = slotBox.top - rootBox.top;
    const x = slotBox.left - rootBox.left;
    const glide = lineTop.current !== null && Math.abs(lineTop.current - y) < 2;
    lineTop.current = y;
    caret.style.visibility = 'visible';
    caret.style.left = `${x}px`;
    caret.style.top = `${y}px`;
    caret.style.transition = glide ? '' : 'none';
    scrollCaretIntoBand(slot);
    const frame = window.requestAnimationFrame(() => scrollCaretIntoBand(slot));
    return () => window.cancelAnimationFrame(frame);
  }, [
    attempt.typed,
    attempt.rejectedWord,
    focused,
    revealed,
    difficulty,
    hideOffset,
    attempt.status,
  ]);

  useEffect(() => {
    const input = inputRef.current;
    if (!input) {
      return;
    }

    const onBeforeInput = (event: InputEvent) => {
      event.preventDefault();

      setAttempt((current) => {
        const isFirst = current.keystrokes.length === 0;
        if (isFirst) {
          originRef.current = performance.now();
        }
        const t =
          isFirst || originRef.current === null
            ? 0
            : Math.round(performance.now() - originRef.current);
        const keys = keystrokesFromInput(event, current.typed, t);
        if (keys === 'blocked' || keys.length === 0) {
          if (current.keystrokes.length === 0) {
            originRef.current = null;
          }
          return current;
        }
        let next = current;
        let justFinished: FinishedAttempt | null = null;
        for (const keystroke of keys) {
          const after = applyKeystroke(next, keystroke, {
            fillPunctuation: !punctuationRef.current,
          });
          if (next.status === 'typing' && after.status === 'finished') {
            justFinished = after;
          }
          next = after;
        }
        if (justFinished && !finishedRef.current) {
          finishedRef.current = true;
          const done = justFinished;
          queueMicrotask(() => onCompleteRef.current?.(done));
        }
        return next;
      });
    };

    input.addEventListener('beforeinput', onBeforeInput);
    return () => input.removeEventListener('beforeinput', onBeforeInput);
  }, [verseText]);

  function resume() {
    setFocused(true);
    inputRef.current?.focus();
  }

  function keepTypingFocus(event: React.PointerEvent) {
    event.preventDefault();
    inputRef.current?.focus();
  }

  function changePunctuation(next: boolean) {
    setPunctuationOn(next);
    void updatePunctuationRequired({ punctuationRequired: next });
    if (next) {
      return;
    }
    setAttempt((current) => {
      if (current.status !== 'typing' || current.keystrokes.length === 0) {
        return current;
      }
      const t = originRef.current === null ? 0 : Math.round(performance.now() - originRef.current);
      const filled = fillPendingPunctuation(current, t);
      if (filled.status === 'finished' && !finishedRef.current) {
        finishedRef.current = true;
        queueMicrotask(() => onCompleteRef.current?.(filled));
      }
      return filled;
    });
  }

  const idle = !focused;
  const hideOverlay = idle && inView;
  const punctuationTip = punctuationOn ? 'skip punctuation' : 'Require punctuation';
  const hiddenLabel = wordsHiddenLabel(difficulty);
  const hiddenColon = hiddenLabel.lastIndexOf(': ');
  const hiddenLead = hiddenLabel.slice(0, hiddenColon + 1);
  const hiddenValue = hiddenLabel.slice(hiddenColon + 2);

  return (
    <div className="-mx-8 flex min-h-full w-[calc(100%+4rem)] flex-col items-center justify-center px-4 md:mx-0 md:w-full md:px-0">
      <div className="flex w-full max-w-3xl flex-col">
        <div className="mb-3 flex w-full items-center justify-between gap-2">
          <p
            className="font-mono text-xs tabular-nums text-muted-foreground dark:text-gray-400"
            aria-label="Elapsed time"
          >
            {formatClock(elapsedSeconds)}
          </p>
          <div className="flex items-center gap-2">
            <p className={cn(metaClass, 'whitespace-nowrap text-xs')} aria-label="Words hidden">
              {hiddenLead} <span className="text-primary">{hiddenValue}</span>
            </p>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Toggle
                    size="sm"
                    pressed={!punctuationOn}
                    onPressedChange={(skipping) => changePunctuation(!skipping)}
                    onPointerDown={keepTypingFocus}
                    aria-label={punctuationTip}
                    className="size-10 border-0 bg-transparent px-0 text-muted-foreground shadow-none hover:bg-transparent hover:text-muted-foreground focus-visible:ring-0 focus-visible:ring-offset-0 aria-pressed:bg-transparent aria-pressed:text-primary aria-pressed:hover:bg-transparent aria-pressed:hover:text-primary"
                  >
                    <Asterisk />
                  </Toggle>
                </TooltipTrigger>
                <TooltipContent side="top">{punctuationTip}</TooltipContent>
              </Tooltip>
            </TooltipProvider>
            {difficulty > 0 ? (
              <button
                type="button"
                disabled={revealed}
                onClick={() => setRevealed(true)}
                onPointerDown={keepTypingFocus}
                className="w-[8ch] shrink-0 text-center font-mono text-xs text-muted-foreground hover:text-foreground disabled:cursor-default disabled:opacity-100 dark:text-gray-400 dark:hover:text-gray-200 max-sm:min-h-10"
              >
                {revealed ? 'Revealed' : 'Reveal'}
              </button>
            ) : null}
          </div>
        </div>
        <Card
          ref={cardRef}
          onMouseDown={(event) => {
            if ((event.target as HTMLElement).closest('button')) {
              return;
            }
            event.preventDefault();
            resume();
          }}
          className="relative flex h-72 flex-col overflow-hidden rounded-lg border-none bg-popover text-foreground shadow-none outline-none dark:bg-gray-900 dark:text-gray-300 md:h-96"
        >
          <div
            className={cn(
              'flex min-h-0 flex-1 flex-col px-6 py-6 transition-[filter,opacity] duration-150 ease-out motion-reduce:transition-none md:px-12 md:py-8',
              hideOverlay
                ? 'pointer-events-none select-none opacity-50 [filter:blur(12px)]'
                : '[filter:blur(0px)]',
            )}
          >
            <p className={cn(metaClass, 'shrink-0 text-center')}>
              {reference} {translation}
            </p>
            <ScrollArea
              type="scroll"
              className={cn(
                'mt-6 min-h-0 flex-1 md:mt-8',
                '[&_[data-radix-scroll-area-viewport]>div]:!block [&_[data-radix-scroll-area-viewport]>div]:!w-full',
                '[&_[data-orientation=vertical]]:duration-200',
                '[&_[data-orientation=vertical][data-state=visible]]:animate-in [&_[data-orientation=vertical][data-state=visible]]:fade-in',
                '[&_[data-orientation=vertical][data-state=hidden]]:animate-out [&_[data-orientation=vertical][data-state=hidden]]:fade-out',
                'motion-reduce:[&_[data-orientation=vertical]]:animate-none',
              )}
            >
              <div
                ref={passageRef}
                className="relative w-full font-mono text-2xl leading-relaxed md:text-3xl"
              >
                <Passage
                  verseText={verseText}
                  typed={attempt.typed}
                  difficulty={difficulty}
                  hideOffset={hideOffset}
                  revealed={revealed}
                  rejectedWord={attempt.status === 'typing' ? attempt.rejectedWord : null}
                  focused={focused}
                  slots={slots}
                />
                <span
                  ref={caretRef}
                  className={cn(
                    'pointer-events-none absolute w-0.5 bg-primary transition-[left,top] duration-75 ease-out motion-reduce:transition-none',
                    caretIdle && focused && 'animate-caret-blink',
                  )}
                  style={{ height: '1.15em', visibility: 'hidden' }}
                />
              </div>
            </ScrollArea>
          </div>
          <button
            type="button"
            aria-hidden={!hideOverlay}
            tabIndex={hideOverlay ? 0 : -1}
            className={cn(
              'absolute inset-0 cursor-pointer rounded-lg bg-background/70 font-mono text-base font-medium text-foreground transition-opacity duration-150 ease-out hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring motion-reduce:transition-none dark:bg-gray-900/40 dark:text-gray-100 dark:hover:text-white',
              hideOverlay ? 'opacity-100' : 'pointer-events-none opacity-0',
            )}
            onMouseDown={(event) => {
              event.preventDefault();
              resume();
            }}
            onClick={resume}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                event.stopPropagation();
                resume();
              }
            }}
          >
            <span
              className={
                overflows
                  ? 'sticky top-1/2 block -translate-y-1/2 text-center'
                  : 'flex h-full items-center justify-center'
              }
            >
              click here to resume typing
            </span>
          </button>
          <Input
            ref={inputRef}
            autoFocus
            onFocus={() => setFocused(true)}
            onBlur={(event) => {
              const next = event.relatedTarget;
              if (next instanceof Node && cardRef.current?.contains(next)) {
                inputRef.current?.focus();
                return;
              }
              setFocused(false);
            }}
            onKeyDown={(event: React.KeyboardEvent<HTMLInputElement>) => {
              if (event.key.startsWith('Arrow')) {
                event.preventDefault();
              }
            }}
            onPaste={(event) => event.preventDefault()}
            onDrop={(event) => event.preventDefault()}
            onChange={() => undefined}
            value=""
            className="absolute h-0 w-0 opacity-0"
            aria-label="Verse typing input"
          />
        </Card>
        <div className="mt-3">
          <Progress
            value={queueTotal === 0 ? 0 : (queuePosition / queueTotal) * 100}
            aria-label={`Verse ${queuePosition} of ${queueTotal}`}
            aria-valuetext={`${queuePosition} of ${queueTotal}`}
          />
          <p className={cn(metaClass, 'mt-1 text-right text-xs')}>
            ({queuePosition} of {queueTotal})
          </p>
        </div>
      </div>
    </div>
  );
};

export default VerseTyper;
