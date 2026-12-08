'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { updatePunctuationRequired } from '@/actions/punctuation';
import { updateReviewSettings } from '@/actions/reviewSettings';
import { Asterisk } from 'lucide-react';

import { Input } from '@/component-library/input';
import { Label } from '@/component-library/label';
import { toast } from '@/component-library/toast/use-toast';
import { ToggleGroup, ToggleGroupItem } from '@/component-library/toggle-group';
import { REVIEW_LIMIT_MAX, REVIEW_LIMIT_MIN } from '@/lib/reviewSettings';

const ReviewSection = ({
  reviewLimit,
  punctuationRequired,
}: {
  reviewLimit: number;
  punctuationRequired: boolean;
}) => {
  const router = useRouter();
  const [limit, setLimit] = useState(String(reviewLimit));
  const [seenLimit, setSeenLimit] = useState(reviewLimit);
  const [requirePunctuation, setRequirePunctuation] = useState(punctuationRequired);
  const [seenRequired, setSeenRequired] = useState(punctuationRequired);
  const [saving, setSaving] = useState(false);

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
          className="w-full md:max-w-sm"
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
      </div>
      <div>
        <Label id="punctuation-label">Punctuation</Label>
        <ToggleGroup
          type="single"
          variant="outline"
          className="mt-2 w-full flex-col items-stretch justify-start md:w-auto md:flex-row"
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
          <ToggleGroupItem value="require">
            <Asterisk className="text-muted-foreground" />
            Require punctuation
          </ToggleGroupItem>
          <ToggleGroupItem value="skip" className="group">
            <Asterisk className="text-primary" />
            Skip punctuation
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
    </div>
  );
};

export default ReviewSection;
