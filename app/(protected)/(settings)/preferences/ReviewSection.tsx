'use client';

import { useState } from 'react';
import { updatePunctuationRequired } from '@/actions/punctuation';
import { updateReviewSettings } from '@/actions/reviewSettings';
import { FormError, FormSuccess } from '@/app/ui/formMessage';
import { Button } from '@/component-library/button';
import { Input } from '@/component-library/input';
import { Label } from '@/component-library/label';
import { Toggle } from '@/component-library/toggle';
import { REVIEW_LIMIT_MAX, REVIEW_LIMIT_MIN } from '@/lib/reviewSettings';

const ReviewSection = ({
  reviewLimit,
  punctuationRequired,
}: {
  reviewLimit: number;
  punctuationRequired: boolean;
}) => {
  const [limit, setLimit] = useState(String(reviewLimit));
  const [requirePunctuation, setRequirePunctuation] = useState(punctuationRequired);
  const [seenRequired, setSeenRequired] = useState(punctuationRequired);
  const [error, setError] = useState<string | undefined>();
  const [success, setSuccess] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  if (punctuationRequired !== seenRequired) {
    setSeenRequired(punctuationRequired);
    setRequirePunctuation(punctuationRequired);
  }

  return (
    <div id="review-settings" className="flex flex-col gap-4">
      <FormError message={error} />
      <FormSuccess message={success} />
      <div>
        <Label htmlFor="reviewLimit">Verses per daily review</Label>
        <Input
          id="reviewLimit"
          type="number"
          min={REVIEW_LIMIT_MIN}
          max={REVIEW_LIMIT_MAX}
          value={limit}
          onChange={(event) => setLimit(event.target.value)}
        />
      </div>
      <div className="flex items-center gap-3">
        <Toggle
          id="punctuationRequired"
          pressed={requirePunctuation}
          aria-label="Require punctuation"
          onPressedChange={(required) => {
            const previous = requirePunctuation;
            setRequirePunctuation(required);
            setError(undefined);
            setSuccess(undefined);
            void updatePunctuationRequired({ punctuationRequired: required }).then((result) => {
              if ('error' in result) {
                setRequirePunctuation(previous);
                setError(result.error);
                setSuccess(undefined);
                return;
              }
              setError(undefined);
              setSuccess(result.success);
            });
          }}
        />
        <Label htmlFor="punctuationRequired">Require punctuation</Label>
      </div>
      <Button
        className="self-start"
        disabled={saving}
        onClick={() => {
          setSaving(true);
          void updateReviewSettings({
            reviewLimit: Number(limit),
          }).then((result) => {
            setSaving(false);
            setError('error' in result ? result.error : undefined);
            setSuccess('success' in result ? result.success : undefined);
          });
        }}
      >
        Save
      </Button>
    </div>
  );
};

export default ReviewSection;
