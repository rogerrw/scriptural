import { Progress } from '@/component-library/progress';
import { experienceLevel } from '@/lib/experience';

const LevelBar = ({ experience }: { experience: number }) => {
  const { level, earned, size } = experienceLevel(experience);

  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm">Level {level}</p>
      <Progress
        value={(earned / size) * 100}
        aria-label={`Level ${level}, ${earned} of ${size} experience`}
      />
      <p className="text-xs text-muted-foreground">
        {earned} / {size} XP to level {level + 1}
      </p>
    </div>
  );
};

export default LevelBar;
