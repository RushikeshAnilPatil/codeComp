import {
  Braces,
  Code2,
  Coffee,
  Cpu,
  Database,
  GitBranch,
  Layers,
  Palette,
  Terminal,
  Zap,
  type LucideProps,
} from 'lucide-react';
import type { SubjectDefinition } from '../types/challenge';

const ICON_MAP: Record<SubjectDefinition['iconName'], React.ComponentType<LucideProps>> = {
  terminal: Terminal,
  'code-2': Code2,
  palette: Palette,
  zap: Zap,
  coffee: Coffee,
  cpu: Cpu,
  database: Database,
  layers: Layers,
  'git-branch': GitBranch,
  braces: Braces,
};

export function SubjectIcon({
  name,
  className = 'w-5 h-5',
  style,
}: {
  name: SubjectDefinition['iconName'];
  className?: string;
  style?: React.CSSProperties;
}) {
  const Icon = ICON_MAP[name] ?? Cpu;
  return <Icon className={className} style={style} />;
}
