'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import { updateCosmetic, updateTitle } from '@/actions/rewards';
import { Label } from '@/component-library/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/component-library/select';
import { toast } from '@/component-library/toast/use-toast';
import { achievementById } from '@/lib/achievements';
import { COSMETICS, type CosmeticField, type Cosmetics, type Option } from '@/lib/unlocks';

const FIELDS: readonly { field: CosmeticField; label: string }[] = [
  { field: 'caretStyle', label: 'Caret' },
  { field: 'typingFont', label: 'Typing font' },
  { field: 'completionEffect', label: 'Completion effect' },
  { field: 'profileFrame', label: 'Profile frame' },
];

const NO_TITLE = 'none';

function RewardSelect({
  id,
  label,
  value,
  options,
  level,
  save,
}: {
  id: string;
  label: string;
  value: string;
  options: readonly Option[];
  level: number;
  save: (value: string) => Promise<{ success: string } | { error: string }>;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState(value);
  const [saving, setSaving] = useState(false);

  const choose = (next: string) => {
    const previous = selected;
    setSelected(next);
    setSaving(true);
    void save(next)
      .catch(() => ({ error: 'This setting could not be saved.' }))
      .then((result) => {
        setSaving(false);
        if ('error' in result) {
          setSelected(previous);
          toast({ variant: 'error', description: result.error });
          return;
        }
        router.refresh();
      });
  };

  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Select value={selected} disabled={saving} onValueChange={choose}>
        <SelectTrigger id={id} className="w-full md:max-w-sm">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.id} value={option.id} disabled={option.level > level}>
              {option.label}
              {option.level > level ? ` (level ${option.level})` : ''}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

const RewardsSection = ({
  level,
  cosmetics,
  title,
  achievements,
}: {
  level: number;
  cosmetics: Cosmetics;
  title: string | null;
  achievements: readonly string[];
}) => {
  const titles = achievements.flatMap((id) => {
    const achievement = achievementById(id);
    return achievement ? [{ id, label: achievement.name, level: 1 }] : [];
  });

  return (
    <div id="reward-settings" className="mt-8 flex flex-col gap-4">
      <h3 className="text-base font-semibold">Rewards</h3>
      {FIELDS.map(({ field, label }) => (
        <RewardSelect
          key={field}
          id={field}
          label={label}
          value={cosmetics[field]}
          options={COSMETICS[field]}
          level={level}
          save={(value) => updateCosmetic({ field, value })}
        />
      ))}
      <RewardSelect
        id="profileTitle"
        label="Title"
        value={title ?? NO_TITLE}
        options={[{ id: NO_TITLE, label: 'None', level: 1 }, ...titles]}
        level={level}
        save={(value) => updateTitle({ title: value === NO_TITLE ? null : value })}
      />
      <p className="text-sm text-muted-foreground">Each achievement you earn adds a title.</p>
    </div>
  );
};

export default RewardsSection;
