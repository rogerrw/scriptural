import type { SessionReward } from '@/lib/progress';

const SessionRewards = ({ reward }: { reward: SessionReward }) => (
  <div
    role="status"
    className="fadein w-full max-w-sm space-y-2 rounded-lg bg-card p-6 text-center font-mono text-card-foreground"
  >
    <p className="text-2xl text-primary">+{reward.xp} XP</p>
    {reward.leveledUp ? <p className="font-semibold">You reached level {reward.level}</p> : null}
    {reward.unlocked.map((label) => (
      <p key={label} className="text-sm">
        Unlocked: {label}
      </p>
    ))}
    {reward.achievements.map((name) => (
      <p key={name} className="text-sm">
        Achievement: {name}
      </p>
    ))}
    {reward.streak === null ? null : (
      <p className="text-sm text-muted-foreground">{reward.streak}-day streak</p>
    )}
  </div>
);

export default SessionRewards;
