import { Box, UserRound, Zap } from 'lucide-react-native';
import type { Field } from '../pao/types';

export type { LucideIcon } from 'lucide-react-native';
export { Activity, ArrowDown, ArrowRight, BookOpen, CalendarClock, ChartNoAxesCombined, Check,
  CheckSquare, ChevronDown, ChevronRight, Circle, CircleCheck, Download, Eye, EyeOff, Flag, Hash,
  House, Info, Layers, LayoutGrid, ListFilter, Minus, Palette, Pencil, Play, Plus, RotateCcw, Save, ScanEye,
  Settings, Share2, Shuffle, SlidersHorizontal, Sparkles, Target, Timer, Trophy, Upload, X, Zap } from 'lucide-react-native';

export const fieldIcons: Record<Field, typeof UserRound> = { person: UserRound, action: Zap, object: Box };
