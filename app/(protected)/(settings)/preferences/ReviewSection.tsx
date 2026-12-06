'use client';

import { useState } from 'react';
import { updateReviewSettings } from '@/actions/reviewSettings';
import { FormError, FormSuccess } from '@/app/ui/formMessage';
import { Button } from '@/component-library/button';
import { Input } from '@/component-library/input';
import { Label } from '@/component-library/label';
import { REVIEW_LIMIT_MAX, REVIEW_LIMIT_MIN } from '@/lib/reviewSettings';

const ReviewSection = ({ reviewLimit }: { reviewLimit: number }) => {
  const [limit, setLimit] = useState(String(reviewLimit));
  const [error, setError] = useState<string | undefined>();
  const [success, setSuccess] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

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
