// ./desktop/src/lib/command-palette.ts
// Matching and ranking for the command palette (Ctrl+K). Every typed word must appear in the label, group
// or keywords; matches at the start of the label come first. Pure, unit-tested (pnpm test:command-palette).

export interface PaletteCommand {
  id: string;
  label: string;
  group: string;
  /** Extra words that find the command, such as an older name. */
  keywords?: string;
  shortcut?: string;
  disabled?: boolean;
  run: () => unknown;
}

const plain = (text: string) => text.normalize("NFKD").replace(/\p{M}/gu, "").toLocaleLowerCase();

export function matchCommands(commands: readonly PaletteCommand[], query: string, limit = 60): PaletteCommand[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (!words.length) return commands.slice(0, limit);
  return commands
    .map((command, index) => {
      const label = plain(command.label);
      const text = `${label} ${plain(command.group)} ${plain(command.keywords ?? "")}`;
      if (!words.every((word) => text.includes(word))) return null;
      const score = label.startsWith(words[0]) ? 0 : label.split(/\s+/).some((part) => part.startsWith(words[0])) ? 1 : label.includes(words[0]) ? 2 : 3;
      return { command, score, index };
    })
    .filter((item) => item !== null)
    .sort((left, right) => left.score - right.score || left.index - right.index)
    .slice(0, limit)
    .map((item) => item.command);
}

/** The next enabled position from `from`, wrapping round; -1 when nothing is enabled. */
export function stepCommand(commands: readonly PaletteCommand[], from: number, step: 1 | -1): number {
  for (let offset = 1; offset <= commands.length; offset += 1) {
    const index = (from + step * offset + commands.length * (offset + 1)) % commands.length;
    if (!commands[index].disabled) return index;
  }
  return -1;
}
