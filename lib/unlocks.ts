export type Option = {
  readonly id: string;
  readonly label: string;
  readonly level: number;
};

// The one list of what each level opens. Server actions check it on write, and
// the settings screens read it to show what is still locked. The first option
// of each kind is the free default.
export const COSMETICS = {
  caretStyle: [
    { id: 'bar', label: 'Bar', level: 1 },
    { id: 'block', label: 'Block', level: 2 },
    { id: 'underline', label: 'Underline', level: 2 },
  ],
  completionEffect: [
    { id: 'none', label: 'None', level: 1 },
    { id: 'glow', label: 'Glow', level: 5 },
    { id: 'sparks', label: 'Sparks', level: 5 },
  ],
  typingFont: [
    { id: 'mono', label: 'Mono', level: 1 },
    { id: 'serif', label: 'Serif', level: 7 },
    { id: 'sans', label: 'Sans', level: 7 },
  ],
  profileFrame: [
    { id: 'none', label: 'None', level: 1 },
    { id: 'gold', label: 'Gold', level: 15 },
    { id: 'olive', label: 'Olive', level: 15 },
  ],
} as const satisfies Record<string, readonly Option[]>;

export type CosmeticField = keyof typeof COSMETICS;
export type CosmeticValue<Field extends CosmeticField> = (typeof COSMETICS)[Field][number]['id'];
export type Cosmetics = { readonly [Field in CosmeticField]: CosmeticValue<Field> };

export const THEME_LEVELS: Readonly<Record<string, number>> = {
  gethsemane: 3,
  galilee: 20,
};

export const FIRST_CHARACTER_LEVEL = 10;

const LADDER: readonly { readonly level: number; readonly label: string }[] = [
  { level: 2, label: 'Caret styles' },
  { level: 3, label: 'Gethsemane dark theme' },
  { level: 5, label: 'Completion effects' },
  { level: 7, label: 'Typing fonts' },
  { level: FIRST_CHARACTER_LEVEL, label: 'First letter mode' },
  { level: 15, label: 'Profile frames' },
  { level: 20, label: 'Galilee light theme' },
];

export function themeLevel(id: string): number {
  return THEME_LEVELS[id] ?? 1;
}

export function isCosmeticField(value: string): value is CosmeticField {
  return Object.hasOwn(COSMETICS, value);
}

// Null when the value may be saved. Otherwise the message to show.
export function cosmeticRefusal(field: CosmeticField, value: string, level: number): string | null {
  const option = COSMETICS[field].find((candidate) => candidate.id === value);
  if (!option) {
    return 'Choose one of the options.';
  }
  return option.level > level ? `Unlocks at level ${option.level}.` : null;
}

export function accountCosmetics(stored: Record<CosmeticField, string>): Cosmetics {
  const pick = <Field extends CosmeticField>(field: Field) =>
    (COSMETICS[field].find((option) => option.id === stored[field]) ?? COSMETICS[field][0])
      .id as CosmeticValue<Field>;
  return {
    caretStyle: pick('caretStyle'),
    completionEffect: pick('completionEffect'),
    typingFont: pick('typingFont'),
    profileFrame: pick('profileFrame'),
  };
}

export function unlocksBetween(before: number, after: number): string[] {
  return LADDER.filter(({ level }) => level > before && level <= after).map(({ label }) => label);
}

export function nextUnlock(level: number): { level: number; label: string } | null {
  return LADDER.find((step) => step.level > level) ?? null;
}
