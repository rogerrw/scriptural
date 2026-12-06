'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { updateReviewSettings } from '@/actions/reviewSettings';
import { FormError, FormSuccess } from '@/app/ui/formMessage';
import { Button } from '@/component-library/button';
import { Input } from '@/component-library/input';
import { Label } from '@/component-library/label';
import type { PublicProfile } from '@/lib/profile';
import { isTimeZone } from '@/lib/reviewSettings';

const AccountSection = ({
  username,
  memberSince,
  reviewLimit,
  timezone,
}: PublicProfile & { reviewLimit: number; timezone: string | null }) => {
  const router = useRouter();
  const [zone, setZone] = useState(timezone ?? '');
  const [error, setError] = useState<string | undefined>();
  const [success, setSuccess] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  return (
    <div id="profile-settings" className="flex flex-col gap-4">
      <div>
        <Label>Username</Label>
        <p className="whitespace-pre-wrap">{username}</p>
      </div>
      <div>
        <Label>Member since</Label>
        <p>{memberSince}</p>
      </div>
      <div>
        <Label htmlFor="timezone">Timezone</Label>
        <Input
          id="timezone"
          value={zone}
          onChange={(event) => setZone(event.target.value)}
          placeholder="America/Los_Angeles"
        />
      </div>
      <FormError message={error} />
      <FormSuccess message={success} />
      <Button
        className="self-start"
        disabled={saving}
        onClick={() => {
          if (!isTimeZone(zone)) {
            setError('Unknown timezone.');
            setSuccess(undefined);
            return;
          }

          setSaving(true);
          void updateReviewSettings({
            reviewLimit,
            timezone: zone,
          }).then((result) => {
            setSaving(false);
            if ('error' in result) {
              setError(result.error);
              setSuccess(undefined);
              return;
            }

            setError(undefined);
            setSuccess('Timezone saved.');
            router.refresh();
          });
        }}
      >
        Save
      </Button>
    </div>
  );
};

export default AccountSection;
