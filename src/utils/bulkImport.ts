/**
 * Bulk onboarding helpers: CSV intake plus lightweight Jira / Azure DevOps
 * adapters. All adapters produce an ExportPayload so the same parseImport()
 * validation path used by JSON restore also guards bulk imports.
 *
 * Documented CSV header mapping (header names are case/space/underscore
 * insensitive, e.g. "Group Path" and "group_path" both work):
 *
 *   groupPath    slash-separated hierarchy path, e.g. Technology/Engineering
 *   title        card title (required)
 *   category     one of the Category values (required)
 *   type         one of the CardType values (optional; inferred from category)
 *   metadata     optional JSON object string, e.g. "{""members"":[""Ada""]}"
 *   connections  optional semicolon-separated card titles; creates INFORMS links
 *
 * Jira / Azure DevOps adapters accept a pasted JSON array of issues/work items
 * (no API credentials needed) or CSV in the mapping above. JSON links become
 * DEPENDS_ON connections. The mapping is intentionally simple:
 *
 *   epic / initiative -> DEMAND card, story / feature / task -> WORK_ITEM card
 *   team              -> TEAM card, board -> WORK card in DELIVERY_BOARDS
 *   epic name / area path / project becomes the parent group path
 */

import {
  Category,
  CardType,
  ConnectionDirection,
  ConnectionType,
  DemandType,
  Frequency,
  TeamType,
} from '@/types';
import type { Card, CardMetadata, Connection, Group, Result } from '@/types';
import { EXPORT_VERSION, parseImport } from './dataPortability';
import type { ExportPayload } from './dataPortability';

type Validation = Result<ExportPayload, string[]>;

interface ImportRecord {
  /** Human-readable origin used in error messages, e.g. "Row 3". */
  source: string;
  title: string;
  groupPath: string;
  category: Category;
  type: CardType;
  metadata: CardMetadata;
  /** Target card titles; unresolved targets are reported and skipped. */
  connections: string[];
}

const GROUP_COLORS = ['#3b82f6', '#14b8a6', '#8b5cf6', '#f59e0b', '#ec4899'] as const;

const TYPE_FOR_CATEGORY: Record<Category, CardType> = {
  [Category.SOURCES_OF_DEMAND]: CardType.DEMAND,
  [Category.TEAMS_UNITS]: CardType.TEAM,
  [Category.RITUALS_MEETINGS]: CardType.RITUAL,
  [Category.WORK_ITEMS]: CardType.WORK_ITEM,
  [Category.DELIVERY_BOARDS]: CardType.WORK,
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isOneOf = <T extends string>(values: readonly T[], value: unknown): value is T =>
  typeof value === 'string' && (values as readonly string[]).includes(value);

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((entry) => typeof entry === 'string');

const asText = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined;

const normalizeHeader = (value: string): string =>
  value.replace(/^\uFEFF/, '').trim().toLowerCase().replace(/[\s_-]+/g, '');

/** Stable, readable id: name + a deterministic hash of the source value. */
const slug = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);

const hash = (value: string): string => {
  let result = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 16777619);
  }
  return (result >>> 0).toString(36);
};

const makeId = (prefix: string, value: string): string =>
  `${prefix}-${slug(value) || 'item'}-${hash(value)}`;

/** Guarantees no id collisions if two distinct values hash identically. */
const uniqueId = (base: string, used: Set<string>): string => {
  let candidate = base;
  let suffix = 2;
  while (used.has(candidate)) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  used.add(candidate);
  return candidate;
};

/** Parse only known CardMetadata keys; unknown JSON fields are ignored. */
function toMetadata(value: unknown): CardMetadata | null {
  if (!isRecord(value)) return null;
  const metadata: CardMetadata = {};

  if (isStringArray(value.members)) metadata.members = value.members;
  if (isStringArray(value.attendees)) metadata.attendees = value.attendees;
  if (isOneOf(Object.values(TeamType), value.teamType)) metadata.teamType = value.teamType;
  if (isOneOf(Object.values(Frequency), value.frequency)) metadata.frequency = value.frequency;
  if (isOneOf(Object.values(DemandType), value.demandType)) metadata.demandType = value.demandType;
  if (typeof value.wipLimit === 'number') metadata.wipLimit = value.wipLimit;

  const stringKeys = [
    'purpose',
    'outcome',
    'informationNeeded',
    'decisions',
    'process',
    'boardType',
    'status',
    'originGroupId',
  ] as const;
  for (const key of stringKeys) {
    const entry = value[key];
    if (typeof entry === 'string') metadata[key] = entry;
  }
  return metadata;
}

/**
 * Parse CSV with quoted fields (commas, newlines and escaped "" quotes).
 * Header names are normalized; row-level problems are reported with row
 * numbers instead of throwing.
 */
export function parseCsv(text: string): { rows: Record<string, string>[]; errors: string[] } {
  const errors: string[] = [];
  const table: string[][] = [];
  let field = '';
  let record: string[] = [];
  let inQuotes = false;
  const source = text.replace(/^\uFEFF/, '');

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (inQuotes) {
      if (char === '"') {
        if (source[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
    } else if (char === '"' && field.trim() === '') {
      inQuotes = true;
    } else if (char === ',') {
      record.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      record.push(field);
      table.push(record);
      record = [];
      field = '';
      if (char === '\r' && source[index + 1] === '\n') index += 1;
    } else {
      field += char;
    }
  }

  if (inQuotes) errors.push(`Row ${table.length + 1}: unterminated quoted field`);
  if (field !== '' || record.length > 0) {
    record.push(field);
    table.push(record);
  }

  const nonEmpty = table.filter((entry) => entry.some((cell) => cell.trim() !== ''));
  if (nonEmpty.length === 0) {
    errors.push('CSV is empty: a header row is required');
    return { rows: [], errors };
  }

  const header = nonEmpty[0].map(normalizeHeader);
  const seen = new Set<string>();
  header.forEach((name, index) => {
    if (name === '') errors.push(`Header: column ${index + 1} has no name`);
    else if (seen.has(name)) errors.push(`Header: duplicate column "${name}"`);
    seen.add(name);
  });

  const rows: Record<string, string>[] = [];
  for (let index = 1; index < nonEmpty.length; index += 1) {
    const cells = nonEmpty[index];
    if (cells.length !== header.length) {
      errors.push(`Row ${index + 1}: expected ${header.length} columns, found ${cells.length}`);
    }
    const row: Record<string, string> = {};
    header.forEach((name, column) => {
      if (name !== '') row[name] = (cells[column] ?? '').trim();
    });
    rows.push(row);
  }

  return { rows, errors };
}

/** Convert CSV rows into records, collecting one error per bad row. */
function recordsFromCsv(text: string): { records: ImportRecord[]; errors: string[] } {
  const { rows, errors } = parseCsv(text);
  if (rows.length === 0) return { records: [], errors };

  const available = new Set(Object.keys(rows[0]));
  for (const column of ['title', 'category', 'grouppath'] as const) {
    if (!available.has(column)) errors.push(`Missing required column "${column}"`);
  }

  const records: ImportRecord[] = [];
  rows.forEach((row, index) => {
    const label = `Row ${index + 2}`;
    const title = row.title;
    if (!title) {
      errors.push(`${label}: title is required`);
      return;
    }

    const categoryValue = row.category;
    if (!isOneOf(Object.values(Category), categoryValue)) {
      errors.push(
        `${label}: invalid category "${categoryValue}" (expected ${Object.values(Category).join(', ')})`,
      );
      return;
    }
    const category = categoryValue;

    const typeValue = row.type;
    let type: CardType = TYPE_FOR_CATEGORY[category];
    if (typeValue) {
      if (!isOneOf(Object.values(CardType), typeValue)) {
        errors.push(
          `${label}: invalid type "${typeValue}" (expected ${Object.values(CardType).join(', ')})`,
        );
        return;
      }
      type = typeValue;
    }

    let metadata: CardMetadata = {};
    const metadataText = row.metadata;
    if (metadataText) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(metadataText);
      } catch {
        errors.push(`${label}: metadata must be a valid JSON object`);
        return;
      }
      const converted = toMetadata(parsed);
      if (!converted) {
        errors.push(`${label}: metadata must be a valid JSON object`);
        return;
      }
      metadata = converted;
    }

    const connections = (row.connections ?? '')
      .split(';')
      .map((entry) => entry.trim())
      .filter((entry) => entry !== '');

    records.push({
      source: label,
      title,
      groupPath: row.grouppath || 'Imported',
      category,
      type,
      metadata,
      connections,
    });
  });

  return { records, errors };
}

/** Build groups, cards and connections, then validate via parseImport(). */
function buildPayload(
  records: ImportRecord[],
  connectionType: ConnectionType,
  collectedErrors: string[],
): Validation {
  const errors = [...collectedErrors];
  const now = new Date();
  const groups: Group[] = [];
  const groupByPath = new Map<string, string>();
  const usedGroupIds = new Set<string>();
  const siblingOrder = new Map<string, number>();
  const cards: Card[] = [];
  const cardIdByTitle = new Map<string, string>();
  const usedCardIds = new Set<string>();
  const pendingConnections: { record: ImportRecord; target: string }[] = [];

  for (const record of records) {
    const segments = record.groupPath.split('/').map((part) => part.trim()).filter(Boolean);
    const path = segments.length > 0 ? segments : ['Imported'];
    let parentId: string | undefined;
    const accumulated: string[] = [];

    for (const segment of path) {
      accumulated.push(segment);
      const key = accumulated.join('/').toLowerCase();
      let id = groupByPath.get(key);
      if (!id) {
        id = uniqueId(makeId('group', key), usedGroupIds);
        const orderKey = parentId ?? 'root';
        const order = siblingOrder.get(orderKey) ?? 0;
        siblingOrder.set(orderKey, order + 1);
        groups.push({
          id,
          name: segment,
          color: GROUP_COLORS[groups.length % GROUP_COLORS.length],
          order,
          parentId,
          createdAt: now,
          updatedAt: now,
        });
        groupByPath.set(key, id);
      }
      parentId = id;
    }

    // The loop always runs at least once, so parentId is set here.
    if (parentId === undefined) continue;
    const id = uniqueId(makeId('card', `${record.title}|${parentId}`), usedCardIds);
    cards.push({
      id,
      groupId: parentId,
      category: record.category,
      type: record.type,
      title: record.title,
      metadata: record.metadata,
      createdAt: now,
      updatedAt: now,
    });
    const titleKey = record.title.toLowerCase();
    if (!cardIdByTitle.has(titleKey)) cardIdByTitle.set(titleKey, id);

    for (const target of record.connections) {
      pendingConnections.push({ record, target });
    }
  }

  const connections: Connection[] = [];
  const usedConnectionIds = new Set<string>();
  for (const { record, target } of pendingConnections) {
    const sourceId = cardIdByTitle.get(record.title.toLowerCase());
    const targetId = cardIdByTitle.get(target.toLowerCase());
    if (!targetId) {
      errors.push(`${record.source}: unresolved connection target "${target}"`);
      continue;
    }
    if (!sourceId || sourceId === targetId) {
      errors.push(`${record.source}: cannot connect "${record.title}" to itself`);
      continue;
    }
    connections.push({
      id: uniqueId(makeId('connection', `${record.title}|${target}`), usedConnectionIds),
      sourceCardId: sourceId,
      targetCardId: targetId,
      direction: ConnectionDirection.SOURCE_TO_TARGET,
      type: connectionType,
      createdAt: now,
    });
  }

  const payload: ExportPayload = {
    version: EXPORT_VERSION,
    exportedAt: now.toISOString(),
    groups,
    cards,
    connections,
    nodePositions: {},
    isDarkMode: false,
  };

  const validated = parseImport(JSON.stringify(payload));
  if (!validated.success) {
    errors.push(`Validation: ${validated.error}`);
    return { success: false, error: errors };
  }
  if (errors.length > 0) return { success: false, error: errors };
  return { success: true, data: validated.data };
}

/** Convert the documented CSV format into a validated ExportPayload. */
export function csvToPayload(text: string): Validation {
  const { records, errors } = recordsFromCsv(text);
  return buildPayload(records, ConnectionType.INFORMS, errors);
}

/** Extract a name from either a plain string or a { name } object. */
const nestedName = (value: unknown): string => {
  const text = asText(value);
  if (text) return text;
  if (isRecord(value)) return asText(value.name) ?? '';
  return '';
};

const itemMapping = (typeName: string): { category: Category; type: CardType; group: string } => {
  const name = typeName.toLowerCase();
  if (name.includes('epic') || name.includes('initiative')) {
    return { category: Category.SOURCES_OF_DEMAND, type: CardType.DEMAND, group: 'Epics' };
  }
  if (name.includes('team')) {
    return { category: Category.TEAMS_UNITS, type: CardType.TEAM, group: 'Teams' };
  }
  if (name.includes('board')) {
    return { category: Category.DELIVERY_BOARDS, type: CardType.WORK, group: 'Boards' };
  }
  return { category: Category.WORK_ITEMS, type: CardType.WORK_ITEM, group: 'Work Items' };
};

const parseJsonArray = (text: string): unknown[] | null => {
  try {
    const value: unknown = JSON.parse(text);
    return Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
};

/** Jira: fields.summary / issuetype / epic and issuelinks -> DEPENDS_ON. */
export function fromJira(text: string): Validation {
  const issues = parseJsonArray(text);
  if (!issues) {
    const { records, errors } = recordsFromCsv(text);
    return buildPayload(records, ConnectionType.DEPENDS_ON, errors);
  }

  const errors: string[] = [];
  const keyToTitle = new Map<string, string>();
  const extracted = issues.map((entry, index) => {
    const issue = isRecord(entry) ? entry : {};
    const fields = isRecord(issue.fields) ? issue.fields : {};
    const key = asText(issue.key) ?? `Jira-${index + 1}`;
    const title = asText(fields.summary) ?? key;
    keyToTitle.set(key.toLowerCase(), title);
    return { key, fields, title };
  });

  const records: ImportRecord[] = extracted.map(({ key, fields, title }) => {
    const typeName = nestedName(fields.issuetype) || 'Story';
    const mapping = itemMapping(typeName);
    const epicName =
      nestedName(fields.epic) ||
      nestedName(fields.epicName) ||
      nestedName(fields.customfield_10014) ||
      nestedName(fields.project) ||
      'Jira Import';
    const dependencies: string[] = [];
    const links = Array.isArray(fields.issuelinks) ? fields.issuelinks : [];
    for (const link of links) {
      if (!isRecord(link)) continue;
      // Outward and inward links are intentionally simplified to a one-way
      // DEPENDS_ON edge from this issue to the linked issue.
      const linked = isRecord(link.outwardIssue) ? link.outwardIssue : link.inwardIssue;
      // Both objects shape { key: "ATL-1" } and plain strings are supported.
      const linkedKey = isRecord(linked) ? asText(linked.key) ?? '' : asText(linked) ?? '';
      if (!linkedKey) continue;
      if (linkedKey.toLowerCase() === key.toLowerCase()) continue;
      const linkedTitle = keyToTitle.get(linkedKey.toLowerCase());
      if (linkedTitle) dependencies.push(linkedTitle);
      else errors.push(`${key}: unresolved issue link "${linkedKey}"`);
    }

    return {
      source: key,
      title,
      groupPath: `${epicName}/${mapping.group}`,
      category: mapping.category,
      type: mapping.type,
      metadata: {
        status: asText(isRecord(fields.status) ? fields.status.name : fields.status),
      },
      connections: dependencies,
    };
  });

  if (records.length === 0) errors.push('No Jira issues found in the pasted data');
  return buildPayload(records, ConnectionType.DEPENDS_ON, errors);
}

/** Azure DevOps: System.Title / System.WorkItemType / System.AreaPath and links. */
export function fromAzureDevOps(text: string): Validation {
  const items = parseJsonArray(text);
  if (!items) {
    const { records, errors } = recordsFromCsv(text);
    return buildPayload(records, ConnectionType.DEPENDS_ON, errors);
  }

  const errors: string[] = [];
  const idToTitle = new Map<string, string>();
  const extracted = items.map((entry, index) => {
    const item = isRecord(entry) ? entry : {};
    const fields = isRecord(item.fields) ? item.fields : {};
    const id = asText(item.id) ?? String(index + 1);
    const title = asText(fields['System.Title']) ?? `Work Item ${id}`;
    idToTitle.set(id, title);
    return { id, fields, title, relations: Array.isArray(item.relations) ? item.relations : [] };
  });

  const records: ImportRecord[] = extracted.map(({ id, fields, title, relations }) => {
    const typeName = asText(fields['System.WorkItemType']) ?? 'Task';
    const mapping = itemMapping(typeName);
    const areaPath = asText(fields['System.AreaPath']) ?? asText(fields['System.TeamProject']) ?? 'Azure DevOps Import';
    const dependencies: string[] = [];

    for (const relation of relations) {
      if (!isRecord(relation)) continue;
      const rel = asText(relation.rel) ?? '';
      if (!/dependency|related/i.test(rel)) continue;
      const target = asText(relation.url) ?? '';
      const linkedId = target.match(/\/(\d+)\/?$/)?.[1];
      if (!linkedId) continue;
      if (linkedId === id) continue;
      const linkedTitle = idToTitle.get(linkedId);
      if (linkedTitle) dependencies.push(linkedTitle);
      else errors.push(`${id}: unresolved work item link "${linkedId}"`);
    }

    const parentId = asText(fields['System.Parent']);
    if (parentId && parentId !== id) {
      const parentTitle = idToTitle.get(parentId);
      if (parentTitle) dependencies.push(parentTitle);
      else errors.push(`${id}: unresolved parent work item "${parentId}"`);
    }

    return {
      source: `Work Item ${id}`,
      title,
      groupPath: `${areaPath.replace(/\\/g, '/')}/${mapping.group}`,
      category: mapping.category,
      type: mapping.type,
      metadata: {
        status: asText(fields['System.State']),
        boardType: asText(fields['System.BoardColumn']),
      },
      connections: dependencies,
    };
  });

  if (records.length === 0) errors.push('No Azure DevOps work items found in the pasted data');
  return buildPayload(records, ConnectionType.DEPENDS_ON, errors);
}
