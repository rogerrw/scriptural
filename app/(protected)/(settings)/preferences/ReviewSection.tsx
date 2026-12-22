'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { updatePunctuationRequired } from '@/actions/punctuation';
import { updateFirstCharacter } from '@/actions/rewards';
import { updateReviewSettings } from '@/actions/reviewSettings';
import { Asterisk, CaseUpper } from 'lucide-react';

import { Input } from '@/component-library/input';
import { Label } from '@/component-library/label';
import { Toggle } from '@/component-library/toggle';
import { toast } from '@/component-library/toast/use-toast';
import { ToggleGroup, ToggleGroupItem } from '@/component-library/toggle-group';
import { FIRST_CHARACTER_LEVEL } from '@/lib/unlocks';
import { REVIEW_LIMIT_MAX, REVIEW_LIMIT_MIN } from '@/lib/reviewSettings';

const stackedToggleClass =
  'h-auto min-h-10 w-full flex-col gap-1 whitespace-normal px-2 py-2 text-center md:h-10 md:w-auto md:flex-row md:gap-2 md:whitespace-nowrap md:px-3';

const ReviewSection = ({
  reviewLimit,
  punctuationRequired,
  firstCharacter,
  level,
}: {
  reviewLimit: number;
  punctuationRequired: boolean;
  firstCharacter: boolean;
  level: number;
}) => {
  const router = useRouter();
  const [limit, setLimit] = useState(String(reviewLimit));
  const [seenLimit, setSeenLimit] = useState(reviewLimit);
  const [requirePunctuation, setRequirePunctuation] = useState(punctuationRequired);
  const [seenRequired, setSeenRequired] = useState(punctuationRequired);
  const [firstCharacterOn, setFirstCharacterOn] = useState(firstCharacter);
  const [saving, setSaving] = useState(false);
  const firstCharacterLocked = level < FIRST_CHARACTER_LEVEL;

  if (reviewLimit !== seenLimit) {
    setSeenLimit(reviewLimit);
    setLimit(String(reviewLimit));
  }

  if (punctuationRequired !== seenRequired) {
    setSeenRequired(punctuationRequired);
    setRequirePunctuation(punctuationRequired);
  }

  const commitLimit = () => {
    const parsed = Number(limit);
    if (!Number.isInteger(parsed) || parsed < REVIEW_LIMIT_MIN || parsed > REVIEW_LIMIT_MAX) {
      setLimit(String(reviewLimit));
      toast({
        variant: 'error',
        description: `A review limit from ${REVIEW_LIMIT_MIN} to ${REVIEW_LIMIT_MAX} is required.`,
      });
      return;
    }
    if (parsed === reviewLimit || saving) {
      return;
    }

    setSaving(true);
    void updateReviewSettings({ reviewLimit: parsed }).then((result) => {
      setSaving(false);
      if ('error' in result) {
        setLimit(String(reviewLimit));
        toast({ variant: 'error', description: result.error });
        return;
      }
      router.refresh();
    });
  };

  return (
    <div id="review-settings" className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">Review</h2>
      <div>
        <Label htmlFor="reviewLimit">Verses per daily review</Label>
        <Input
          id="reviewLimit"
          type="number"
          min={REVIEW_LIMIT_MIN}
          max={REVIEW_LIMIT_MAX}
          className="w-full md:w-20"
          aria-describedby="reviewLimit-help"
          value={limit}
          disabled={saving}
          onChange={(event) => setLimit(event.target.value)}
          onBlur={commitLimit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.currentTarget.blur();
            }
          }}
        />
        <p id="reviewLimit-help" className="mt-2 text-sm text-muted-foreground">
          The maximum is {REVIEW_LIMIT_MAX}.
        </p>
      </div>
      <div>
        <Label id="punctuation-label">Punctuation</Label>
        <ToggleGroup
          type="single"
          variant="outline"
          className="mt-2 grid w-full grid-cols-2 items-stretch gap-2 md:flex md:w-fit md:items-center md:justify-start"
          value={requirePunctuation ? 'require' : 'skip'}
          aria-labelledby="punctuation-label"
          onValueChange={(value) => {
            if (value !== 'require' && value !== 'skip') {
              return;
            }
            const required = value === 'require';
            if (required === requirePunctuation) {
              return;
            }
            const previous = requirePunctuation;
            setRequirePunctuation(required);
            void updatePunctuationRequired({ punctuationRequired: required }).then((result) => {
              if ('error' in result) {
                setRequirePunctuation(previous);
                toast({ variant: 'error', description: result.error });
              }
            });
          }}
        >
          <ToggleGroupItem value="require" className={stackedToggleClass}>
            <Asterisk className="text-muted-foreground" />
            <span className="min-w-0 text-balance">Require punctuation</span>
          </ToggleGroupItem>
          <ToggleGroupItem value="skip" className={`${stackedToggleClass} group`}>
            <Asterisk className="text-primary" />
            <span className="min-w-0 text-balance">Skip punctuation</span>
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
      <div>
        <Toggle
          variant="outline"
          className="gap-2"
          pressed={!firstCharacterLocked && firstCharacterOn}
          disabled={firstCharacterLocked}
          aria-describedby="firstCharacter-help"
          onPressedChange={(next) => {
            setFirstCharacterOn(next);
            void updateFirstCharacter({ firstCharacter: next })
              .catch(() => ({ error: 'This setting could not be saved.' }))
              .then((result) => {
                if ('error' in result) {
                  setFirstCharacterOn(!next);
                  toast({ variant: 'error', description: result.error });
                }
              });
          }}
        >
          <CaseUpper />
          First letter mode
        </Toggle>
        <p id="firstCharacter-help" className="mt-2 text-sm text-muted-foreground">
          {firstCharacterLocked
            ? `Unlocks at level ${FIRST_CHARACTER_LEVEL}.`
            : 'Type only the first letter of each word. These reviews pay no XP.'}
        </p>
      </div>
    </div>
  );
};

export default ReviewSection;
