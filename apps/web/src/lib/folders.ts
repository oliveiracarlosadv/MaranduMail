import { useLiveQuery } from 'dexie-react-hooks';
import { db, type FolderHandleRecord } from './db';

/**
 * Pasta do computador para backups e documentos gerados (File System Access API).
 * Disponível no Chrome, Edge e Opera para computador. Nos demais navegadores
 * os arquivos são baixados para a pasta de downloads.
 */
interface DirectoryPickerWindow {
  showDirectoryPicker?: (options?: {
    id?: string;
    mode?: 'read' | 'readwrite';
  }) => Promise<FileSystemDirectoryHandle>;
}
interface PermissionHandle {
  queryPermission?: (d: { mode: 'readwrite' }) => Promise<PermissionState>;
  requestPermission?: (d: { mode: 'readwrite' }) => Promise<PermissionState>;
}

export function folderPickerSupported(): boolean {
  return typeof (window as DirectoryPickerWindow).showDirectoryPicker === 'function';
}

export async function chooseBackupFolder(): Promise<FolderHandleRecord | null> {
  const picker = (window as DirectoryPickerWindow).showDirectoryPicker;
  if (!picker) return null;
  try {
    const handle = await picker({ id: 'marandu-backup', mode: 'readwrite' });
    const record: FolderHandleRecord = {
      id: 'backup',
      name: handle.name,
      handle,
      savedAt: Date.now(),
    };
    await db.folderHandles.put(record);
    return record;
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return null;
    throw e;
  }
}

export async function forgetBackupFolder(): Promise<void> {
  await db.folderHandles.delete('backup');
}

export function useBackupFolder(): FolderHandleRecord | undefined {
  return useLiveQuery(() => db.folderHandles.get('backup'), []);
}

async function ensurePermission(handle: FileSystemDirectoryHandle): Promise<boolean> {
  const h = handle as FileSystemDirectoryHandle & PermissionHandle;
  if ((await h.queryPermission?.({ mode: 'readwrite' })) === 'granted') return true;
  return (await h.requestPermission?.({ mode: 'readwrite' })) === 'granted';
}

function download(name: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.rel = 'noopener';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export type SaveResult = { where: 'folder'; folder: string } | { where: 'download' };

/** Salva um arquivo na pasta escolhida; sem pasta (ou sem permissão), faz download. */
export async function saveGeneratedFile(name: string, blob: Blob): Promise<SaveResult> {
  const record = await db.folderHandles.get('backup');
  if (record && (await ensurePermission(record.handle))) {
    const file = await record.handle.getFileHandle(name, { create: true });
    const writable = await file.createWritable();
    await writable.write(blob);
    await writable.close();
    return { where: 'folder', folder: record.name };
  }
  download(name, blob);
  return { where: 'download' };
}
