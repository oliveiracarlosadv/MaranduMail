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

/** Pastas configuráveis em Configurações → Diretórios. */
export type FolderKind = FolderHandleRecord['id'];

export async function chooseFolder(kind: FolderKind): Promise<FolderHandleRecord | null> {
  const picker = (window as DirectoryPickerWindow).showDirectoryPicker;
  if (!picker) return null;
  try {
    const handle = await picker({ id: `marandu-${kind}`, mode: 'readwrite' });
    const record: FolderHandleRecord = {
      id: kind,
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

export async function forgetFolder(kind: FolderKind): Promise<void> {
  await db.folderHandles.delete(kind);
}

export function useFolder(kind: FolderKind): FolderHandleRecord | undefined {
  return useLiveQuery(() => db.folderHandles.get(kind), [kind]);
}

export const chooseBackupFolder = () => chooseFolder('backup');
export const forgetBackupFolder = () => forgetFolder('backup');
export const useBackupFolder = () => useFolder('backup');

async function ensurePermission(handle: FileSystemDirectoryHandle, ask = true): Promise<boolean> {
  const h = handle as FileSystemDirectoryHandle & PermissionHandle;
  if ((await h.queryPermission?.({ mode: 'readwrite' })) === 'granted') return true;
  if (!ask) return false;
  try {
    return (await h.requestPermission?.({ mode: 'readwrite' })) === 'granted';
  } catch {
    // Sem gesto do usuário o navegador não deixa pedir permissão.
    return false;
  }
}

/** A pasta ainda pode ser usada sem perguntar nada ao usuário? (para o backup automático) */
export async function folderWritableSilently(kind: FolderKind): Promise<boolean> {
  const record = await db.folderHandles.get(kind);
  return !!record && (await ensurePermission(record.handle, false));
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

/**
 * Salva um arquivo na pasta escolhida para aquele tipo (backup ou arquivos);
 * sem pasta (ou sem permissão), faz download. Com `silent`, não pede permissão nem baixa.
 */
export async function saveGeneratedFile(
  name: string,
  blob: Blob,
  kind: FolderKind = 'backup',
  { silent = false }: { silent?: boolean } = {},
): Promise<SaveResult | null> {
  const record = await db.folderHandles.get(kind);
  if (record && (await ensurePermission(record.handle, !silent))) {
    const file = await record.handle.getFileHandle(name, { create: true });
    const writable = await file.createWritable();
    await writable.write(blob);
    await writable.close();
    return { where: 'folder', folder: record.name };
  }
  if (silent) return null;
  download(name, blob);
  return { where: 'download' };
}
