/**
 * Lightweight History API routing. The URL is the source of truth for the
 * current view, selection and open dialogs, so browser Back/Forward work
 * inside the app instead of leaving it.
 *
 *   /modeller/group/:groupId
 *   /graph/card/:cardId
 *   /flow/demand/:cardId
 *   /cadence/ritual/:cardId
 *   /matrix  /structure  /ownership
 *   ?edit=<cardId>  ?new=<groupId>|<category>  ?settings=<groupId>
 *   ?focus=<cardId>  ?hide=<categories,types>  ?rel=<connectionTypes>
 *   ?collapsed=<groupIds>
 */

import { useCallback, useEffect, useState } from 'react';
import { CardType, Category, ConnectionType } from '@/types';

export type AppView =
  | 'modeller'
  | 'graph'
  | 'flow'
  | 'matrix'
  | 'cadence'
  | 'ownership'
  | 'structure';

const VIEWS: AppView[] = [
  'modeller',
  'graph',
  'flow',
  'matrix',
  'cadence',
  'ownership',
  'structure',
];

export interface AppRoute {
  view: AppView;
  groupId?: string;
  cardId?: string;
  editCardId?: string;
  create?: { groupId: string; category: Category };
  settingsGroupId?: string;
  focusCardId?: string;
  hiddenCategories?: Category[];
  hiddenTypes?: CardType[];
  hiddenRelations?: ConnectionType[];
  collapsedGroupIds?: string[];
}

export function parseLocation(pathname: string, search: string): AppRoute {
  const segments = pathname.split('/').filter(Boolean).map(decodeURIComponent);
  const view = (VIEWS.includes(segments[0] as AppView) ? segments[0] : 'modeller') as AppView;
  const route: AppRoute = { view };

  for (let i = 1; i < segments.length - 1; i += 2) {
    const [key, value] = [segments[i], segments[i + 1]];
    if (key === 'group') route.groupId = value;
    if (key === 'card' || key === 'demand' || key === 'ritual') route.cardId = value;
  }

  const params = new URLSearchParams(search);
  const edit = params.get('edit');
  if (edit) route.editCardId = decodeURIComponent(edit);
  const create = params.get('new');
  if (create) {
    const separator = create.indexOf('|');
    if (separator > 0) {
      route.create = {
        groupId: decodeURIComponent(create.slice(0, separator)),
        category: decodeURIComponent(create.slice(separator + 1)) as Category,
      };
    }
  }
  const settings = params.get('settings');
  if (settings) route.settingsGroupId = decodeURIComponent(settings);
  const focus = params.get('focus');
  if (focus) route.focusCardId = decodeURIComponent(focus);

  const hidden = params.get('hide');
  if (hidden) {
    const values = hidden.split(',').filter(Boolean).map(decodeURIComponent);
    const categories = Object.values(Category) as string[];
    const types = Object.values(CardType) as string[];
    route.hiddenCategories = values.filter((v) => categories.includes(v)) as Category[];
    route.hiddenTypes = values.filter((v) => types.includes(v)) as CardType[];
  }
  const relations = params.get('rel');
  if (relations) {
    const known = Object.values(ConnectionType) as string[];
    route.hiddenRelations = relations
      .split(',')
      .filter(Boolean)
      .map(decodeURIComponent)
      .filter((v) => known.includes(v)) as ConnectionType[];
  }
  const collapsed = params.get('collapsed');
  if (collapsed) route.collapsedGroupIds = collapsed.split(',').filter(Boolean).map(decodeURIComponent);
  return route;
}

export function buildHref(route: AppRoute): string {
  const segments: string[] = [route.view];
  if (route.groupId) segments.push('group', encodeURIComponent(route.groupId));
  if (route.cardId) {
    const key =
      route.view === 'flow' ? 'demand' : route.view === 'cadence' ? 'ritual' : 'card';
    segments.push(key, encodeURIComponent(route.cardId));
  }
  const params = new URLSearchParams();
  if (route.editCardId) params.set('edit', encodeURIComponent(route.editCardId));
  if (route.create) {
    params.set(
      'new',
      `${encodeURIComponent(route.create.groupId)}|${encodeURIComponent(route.create.category)}`
    );
  }
  if (route.settingsGroupId) params.set('settings', encodeURIComponent(route.settingsGroupId));
  if (route.focusCardId) params.set('focus', encodeURIComponent(route.focusCardId));
  if (route.hiddenCategories?.length || route.hiddenTypes?.length) {
    params.set(
      'hide',
      [...(route.hiddenCategories ?? []), ...(route.hiddenTypes ?? [])]
        .map(encodeURIComponent)
        .join(',')
    );
  }
  if (route.hiddenRelations?.length) {
    params.set('rel', route.hiddenRelations.map(encodeURIComponent).join(','));
  }
  if (route.collapsedGroupIds?.length) {
    params.set('collapsed', route.collapsedGroupIds.map(encodeURIComponent).join(','));
  }
  const query = params.toString();
  return `/${segments.join('/')}${query ? `?${query}` : ''}`;
}

export function useAppRoute(): [AppRoute, (next: AppRoute, replace?: boolean) => void] {
  const [route, setRoute] = useState<AppRoute>(() =>
    parseLocation(window.location.pathname, window.location.search)
  );

  useEffect(() => {
    const onPopState = () =>
      setRoute(parseLocation(window.location.pathname, window.location.search));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((next: AppRoute, replace = false) => {
    const href = buildHref(next);
    if (href !== `${window.location.pathname}${window.location.search}`) {
      if (replace) window.history.replaceState(null, '', href);
      else window.history.pushState(null, '', href);
    }
    setRoute(next);
  }, []);

  return [route, navigate];
}
