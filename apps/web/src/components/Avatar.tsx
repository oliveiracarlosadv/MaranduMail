import { cn } from '@marandu/ui';
import {
  Briefcase,
  Building2,
  Feather,
  Heart,
  Leaf,
  Mail,
  Scale,
  Star,
  Sun,
  User,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useMemo } from 'react';
import type { ProfileRecord } from '../lib/db';
import { initialsOf } from '../lib/profile';

export const AVATAR_ICONS: Record<string, { icon: LucideIcon; label: string }> = {
  user: { icon: User, label: 'Pessoa' },
  briefcase: { icon: Briefcase, label: 'Pasta' },
  scale: { icon: Scale, label: 'Balança' },
  building: { icon: Building2, label: 'Empresa' },
  mail: { icon: Mail, label: 'Envelope' },
  feather: { icon: Feather, label: 'Pena' },
  leaf: { icon: Leaf, label: 'Folha' },
  star: { icon: Star, label: 'Estrela' },
  heart: { icon: Heart, label: 'Coração' },
  sun: { icon: Sun, label: 'Sol' },
};

export const AVATAR_COLORS = [
  '#374D29',
  '#457029',
  '#556B2F',
  '#163E7A',
  '#0B1F3A',
  '#7A3E16',
  '#8E2C48',
  '#5B3E96',
  '#2F6B6B',
  '#3F3F46',
];

function usePhotoUrl(photo: Blob | undefined): string | undefined {
  const url = useMemo(() => (photo ? URL.createObjectURL(photo) : undefined), [photo]);
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  return url;
}

export function Avatar({
  profile,
  size = 40,
  className,
}: {
  profile: ProfileRecord;
  size?: number;
  className?: string;
}) {
  const photoUrl = usePhotoUrl(profile.avatarType === 'photo' ? profile.photo : undefined);
  const style = { width: size, height: size };
  if (photoUrl) {
    return (
      <img
        src={photoUrl}
        alt=""
        style={style}
        className={cn('shrink-0 rounded-full object-cover', className)}
      />
    );
  }
  const Icon = AVATAR_ICONS[profile.iconName]?.icon ?? User;
  return (
    <span
      aria-hidden
      style={{ ...style, backgroundColor: profile.avatarColor }}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white',
        className,
      )}
    >
      {profile.avatarType === 'icon' ? (
        <Icon style={{ width: size * 0.5, height: size * 0.5 }} />
      ) : (
        <span style={{ fontSize: size * 0.38 }}>{initialsOf(profile.name)}</span>
      )}
    </span>
  );
}
