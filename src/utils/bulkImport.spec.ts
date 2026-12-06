import { describe, expect, it } from 'vitest';

import { Category, CardType, ConnectionType } from '@/types';

import { parseImport } from './dataPortability';
import { csvToPayload, fromAzureDevOps, fromJira, parseCsv } from './bulkImport';

const expectValidPayload = (result: ReturnType<typeof csvToPayload>) => {
  expect(result.success).toBe(true);
  if (!result.success) throw new Error(result.error.join('; '));
  expect(parseImport(JSON.stringify(result.data)).success).toBe(true);
  return result.data;
};

describe('parseCsv', () => {
  it('parses quoted fields containing commas, escaped quotes and newlines', () => {
    const text = [
      'groupPath,title,category,metadata,connections',
      'Technology/Engineering,"Roadmap, Q1",WORK_ITEMS,"{""status"":""Doing""}","API Team; ""A, B"""',
      'Technology/Engineering,"Line one\nLine two",WORK_ITEMS,,',
    ].join('\n');

    const { rows, errors } = parseCsv(text);

    expect(errors).toEqual([]);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      grouppath: 'Technology/Engineering',
      title: 'Roadmap, Q1',
      category: 'WORK_ITEMS',
      metadata: '{"status":"Doing"}',
      connections: 'API Team; "A, B"',
    });
    expect(rows[1]).toMatchObject({
      grouppath: 'Technology/Engineering',
      title: 'Line one\nLine two',
      connections: '',
    });
  });

  it('reports header and row-level problems with row numbers', () => {
    const { errors } = parseCsv('title,title\nA\n');
    expect(errors.some((error) => /duplicate column/i.test(error))).toBe(true);
    expect(errors.some((error) => /Row 2/.test(error))).toBe(true);

    const unterminated = parseCsv('title\n"never closed\n');
    expect(unterminated.errors.some((error) => /unterminated quoted field/i.test(error))).toBe(true);
  });
});

describe('csvToPayload', () => {
  it('round-trips through parseImport and builds hierarchy plus INFORMS links', () => {
    const text = [
      'groupPath,title,category,type,metadata,connections',
      'Technology/Engineering,API Team,TEAMS_UNITS,TEAM,"{""members"":[""Ada""]}",',
      'Technology/Engineering,API Roadmap,DELIVERY_BOARDS,WORK,,API Team',
    ].join('\n');

    const payload = expectValidPayload(csvToPayload(text));
    expect(payload.groups.map((group) => group.name)).toEqual(['Technology', 'Engineering']);
    expect(payload.groups[1].parentId).toBe(payload.groups[0].id);
    expect(payload.cards).toHaveLength(2);
    expect(payload.cards[0].metadata.members).toEqual(['Ada']);
    expect(payload.connections).toHaveLength(1);
    expect(payload.connections[0].type).toBe(ConnectionType.INFORMS);
    expect(payload.connections[0].sourceCardId).toBe(payload.cards[1].id);
    expect(payload.connections[0].targetCardId).toBe(payload.cards[0].id);
  });

  it('reports invalid categories per row', () => {
    const result = csvToPayload('groupPath,title,category,type\nTechnology,Bad Card,NOT_A_CATEGORY,TEAM\n');
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.some((error) => /Row 2/.test(error) && /category/i.test(error))).toBe(true);
  });

  it('reports unresolved connection targets and skips them', () => {
    const result = csvToPayload(
      'groupPath,title,category,connections\nTechnology,Team A,TEAMS_UNITS,Missing Team\n',
    );
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.some((error) => /Row 2/.test(error) && /unresolved connection target/i.test(error))).toBe(true);
  });

  it('infers a card type from the category when the type column is absent', () => {
    const payload = expectValidPayload(
      csvToPayload('groupPath,title,category\nDemand,Market Trends,SOURCES_OF_DEMAND\n'),
    );
    expect(payload.cards[0].type).toBe(CardType.DEMAND);
    expect(payload.cards[0].category).toBe(Category.SOURCES_OF_DEMAND);
  });
});

describe('Jira adapter', () => {
  it('maps issues to cards and issue links to DEPENDS_ON connections', () => {
    const issues = [
      {
        key: 'ATL-1',
        fields: { summary: 'Customer Onboarding', issuetype: { name: 'Epic' }, project: { name: 'Atlas' } },
      },
      {
        key: 'ATL-2',
        fields: {
          summary: 'Build Portal',
          issuetype: { name: 'Story' },
          epic: { name: 'Customer Onboarding' },
          status: { name: 'In Progress' },
          issuelinks: [{ type: { name: 'Blocks' }, outwardIssue: { key: 'ATL-1' } }],
        },
      },
      {
        key: 'ATL-3',
        fields: { summary: 'Platform Team', issuetype: { name: 'Team' }, project: { name: 'Atlas' } },
      },
    ];

    const payload = expectValidPayload(fromJira(JSON.stringify(issues)));
    expect(payload.cards.map((card) => card.type)).toEqual([
      CardType.DEMAND,
      CardType.WORK_ITEM,
      CardType.TEAM,
    ]);
    expect(payload.cards[1].metadata.status).toBe('In Progress');
    expect(payload.groups.map((group) => group.name)).toContain('Epics');
    expect(payload.groups.map((group) => group.name)).toContain('Teams');
    expect(payload.connections).toHaveLength(1);
    expect(payload.connections[0].type).toBe(ConnectionType.DEPENDS_ON);
  });

  it('also accepts pasted CSV', () => {
    const payload = expectValidPayload(fromJira('groupPath,title,category,type\nAtlas,Big Feature,WORK_ITEMS,WORK_ITEM\n'));
    expect(payload.cards).toHaveLength(1);
    expect(payload.cards[0].title).toBe('Big Feature');
  });
});

describe('Azure DevOps adapter', () => {
  it('maps work items, area paths and dependency links', () => {
    const items = [
      {
        id: 1,
        fields: {
          'System.Title': 'Payments Initiative',
          'System.WorkItemType': 'Initiative',
          'System.TeamProject': 'Finance',
          'System.State': 'Active',
        },
      },
      {
        id: 2,
        fields: {
          'System.Title': 'Payments Board',
          'System.WorkItemType': 'Board',
          'System.AreaPath': 'Finance\\Delivery',
          'System.BoardColumn': 'Doing',
        },
        relations: [
          {
            rel: 'System.LinkTypes.Dependency-Forward',
            url: 'https://dev.azure.com/org/_apis/wit/workItems/1',
          },
        ],
      },
    ];

    const payload = expectValidPayload(fromAzureDevOps(JSON.stringify(items)));
    expect(payload.cards.map((card) => card.type)).toEqual([CardType.DEMAND, CardType.WORK]);
    expect(payload.cards[0].category).toBe(Category.SOURCES_OF_DEMAND);
    expect(payload.cards[1].category).toBe(Category.DELIVERY_BOARDS);
    expect(payload.cards[1].metadata.boardType).toBe('Doing');
    expect(payload.groups.map((group) => group.name)).toEqual(['Finance', 'Epics', 'Delivery', 'Boards']);
    expect(payload.connections).toHaveLength(1);
    expect(payload.connections[0].type).toBe(ConnectionType.DEPENDS_ON);
    expect(payload.connections[0].sourceCardId).toBe(payload.cards[1].id);
  });

  it('also accepts pasted CSV', () => {
    const payload = expectValidPayload(
      fromAzureDevOps('groupPath,title,category,type\nArea,Task One,WORK_ITEMS,WORK_ITEM\n'),
    );
    expect(payload.cards).toHaveLength(1);
  });
});
