import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import type { Attachment } from '../types/organizer';

/** Anexos (fotos, imagens, áudios) de uma nota, em ordem de criação. */
export function useAttachments(itemId: string): Attachment[] {
  return useLiveQuery(() => db.attachments.where('itemId').equals(itemId).sortBy('createdAt'), [itemId]) ?? [];
}
