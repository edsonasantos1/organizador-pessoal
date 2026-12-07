import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import type { OrganizerItem } from '../types/organizer';
import { addDays, startOfDay, toISODate } from '../lib/dates';

export interface ItemGroups {
  overdue: OrganizerItem[];
  today: OrganizerItem[];
  tomorrow: OrganizerItem[];
  upcoming: OrganizerItem[];
  noDate: OrganizerItem[];
  inboxCount: number;
}

const byDateTime = (a: OrganizerItem, b: OrganizerItem) =>
  `${a.dueDate ?? ''}${a.dueTime ?? '99:99'}`.localeCompare(`${b.dueDate ?? ''}${b.dueTime ?? '99:99'}`);

/** Itens ativos agrupados por quando precisam de atenção. Atualiza sozinho a cada mudança no banco. */
export function useItemGroups(): ItemGroups | undefined {
  return useLiveQuery(async () => {
    const all = await db.items.filter((i) => !i.deleted && i.status !== 'concluido').toArray();
    const now = new Date();
    const today = toISODate(startOfDay(now));
    const tomorrow = toISODate(addDays(now, 1));
    const groups: ItemGroups = { overdue: [], today: [], tomorrow: [], upcoming: [], noDate: [], inboxCount: 0 };
    for (const item of all) {
      if (item.status === 'inbox') groups.inboxCount++;
      if (!item.dueDate) groups.noDate.push(item);
      else if (item.dueDate < today) groups.overdue.push(item);
      else if (item.dueDate === today) groups.today.push(item);
      else if (item.dueDate === tomorrow) groups.tomorrow.push(item);
      else groups.upcoming.push(item);
    }
    groups.overdue.sort(byDateTime);
    groups.today.sort(byDateTime);
    groups.tomorrow.sort(byDateTime);
    groups.upcoming.sort(byDateTime);
    groups.noDate.sort((a, b) => b.createdAt - a.createdAt);
    return groups;
  });
}
