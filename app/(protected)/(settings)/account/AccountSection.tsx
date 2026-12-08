'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { updateReviewSettings } from '@/actions/reviewSettings';
import { Input } from '@/component-library/input';
import { Label } from '@/component-library/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/component-library/select';
import { toast } from '@/component-library/toast/use-toast';
import { isTimeZone, timeZoneLabel, timeZoneOptions } from '@/lib/reviewSettings';

const fieldClass = 'w-full md:max-w-sm';

const AccountSection = ({ email, timezone }: { email: string; timezone: string | null }) => {
  const router = useRouter();
  const stored = timezone ?? '';
  const [zone, setZone] = useState(stored);
  const [seen, setSeen] = useState(stored);
  const zones = timeZoneOptions(timezone);
  const [saving, setSaving] = useState(false);

  if (stored !== seen) {
    setSeen(stored);
    setZone(stored);
  }

  const chooseZone = (value: string) => {
    if (!isTimeZone(value) || value === zone || saving) {
      return;
    }

    const previous = zone;
    setZone(value);
    setSaving(true);

    void updateReviewSettings({ timezone: value }).then((result) => {
      setSaving(false);
      if ('error' in result) {
        setZone(previous);
        toast({ variant: 'error', description: result.error });
        return;
      }

      router.refresh();
    });
  };

  return (
    <div id="profile-settings" className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold">Account</h2>
      <div>
        <Label htmlFor="email">Email</Label>
        <Input id="email" value={email} readOnly className={fieldClass} />
      </div>
      <div>
        <Label htmlFor="timezone">Timezone</Label>
        <Select value={zone === '' ? undefined : zone} disabled={saving} onValueChange={chooseZone}>
          <SelectTrigger id="timezone" className={fieldClass}>
            <SelectValue placeholder="Select a timezone" />
          </SelectTrigger>
          <SelectContent>
            {zones.map((name) => (
              <SelectItem key={name} value={name}>
                {timeZoneLabel(name)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
};

export default AccountSection;
