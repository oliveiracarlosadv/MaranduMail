import { useLiveQuery } from 'dexie-react-hooks';
import { DEFAULT_PROFILE, db, type ProfileRecord } from './db';

export async function getProfile(database = db): Promise<ProfileRecord> {
  return { ...DEFAULT_PROFILE, ...(await database.profile.get('me')) };
}

export async function updateProfile(
  patch: Partial<Omit<ProfileRecord, 'id' | 'updatedAt'>>,
  database = db,
): Promise<ProfileRecord> {
  return database.transaction('rw', database.profile, async () => {
    const next: ProfileRecord = {
      ...(await getProfile(database)),
      ...patch,
      id: 'me',
      updatedAt: Date.now(),
    };
    next.name = next.name.trim().slice(0, 80);
    next.subtitle = next.subtitle.trim().slice(0, 120);
    if (!/^#[0-9a-f]{6}$/i.test(next.avatarColor)) next.avatarColor = DEFAULT_PROFILE.avatarColor;
    await database.profile.put(next);
    return next;
  });
}

export async function removeProfilePhoto(database = db): Promise<void> {
  await database.transaction('rw', database.profile, async () => {
    const current = await getProfile(database);
    const { photo: _photo, ...rest } = current;
    await database.profile.put({
      ...rest,
      avatarType: current.avatarType === 'photo' ? 'initials' : current.avatarType,
      updatedAt: Date.now(),
    });
  });
}

export function useProfile(): ProfileRecord {
  return useLiveQuery(() => getProfile(), [], DEFAULT_PROFILE);
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'M';
  const first = parts[0]![0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1]![0] ?? '') : '';
  return (first + last).toUpperCase();
}

export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

/** Reduz a foto para no máximo 256×256 px (recorte central quadrado) e devolve um WebP/JPEG. */
export async function resizePhoto(file: Blob, size = 256): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('O arquivo escolhido não é uma imagem.');
  if (file.size > MAX_PHOTO_BYTES) throw new Error('A imagem tem mais de 10 MB.');
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Não foi possível processar a imagem.');
  ctx.drawImage(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    0,
    0,
    size,
    size,
  );
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/webp', 0.88),
  );
  if (!blob) throw new Error('Não foi possível converter a imagem.');
  return blob;
}
