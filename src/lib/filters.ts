/**
 * Pure, framework-free game filter logic. Has no database imports so it can be
 * shared between build-time helpers and the client-side filter script.
 *
 * @packageDocumentation
 */

/** Query-string parameter name used for selected category ids. */
export const CATEGORY_PARAM = 'category';

/** Query-string parameter name used for selected publisher ids. */
export const PUBLISHER_PARAM = 'publisher';

/** Selected filter ids. An empty list means "no filter" for that group. */
export interface GameFilters {
    /** Ids of the selected categories; a game matching any of them passes. */
    categoryIds: number[];
    /** Ids of the selected publishers; a game matching any of them passes. */
    publisherIds: number[];
}

/**
 * Checks whether a game passes the filters: OR within a group, AND across groups.
 * A group with no selected ids does not filter.
 *
 * @param categoryId - The game's category id, or `null` when it has none.
 * @param publisherId - The game's publisher id, or `null` when it has none.
 * @param filters - The currently selected filters.
 * @returns `true` when the game should be shown.
 */
export function matchesFilters(
    categoryId: number | null,
    publisherId: number | null,
    filters: GameFilters,
): boolean {
    const categoryOk =
        filters.categoryIds.length === 0 ||
        (categoryId !== null && filters.categoryIds.includes(categoryId));
    const publisherOk =
        filters.publisherIds.length === 0 ||
        (publisherId !== null && filters.publisherIds.includes(publisherId));
    return categoryOk && publisherOk;
}

/**
 * Converts raw string values into positive integer ids.
 *
 * @param values - Raw values, typically from a query string.
 * @returns Unique, valid ids sorted ascending; invalid values are dropped.
 */
function parseIds(values: string[]): number[] {
    const ids = new Set<number>();
    for (const value of values) {
        const trimmed = value.trim();
        if (!/^\d+$/.test(trimmed)) continue;
        const id = Number(trimmed);
        if (Number.isSafeInteger(id) && id > 0) ids.add(id);
    }
    return [...ids].sort((a, b) => a - b);
}

/**
 * Reads filters from a query string, ignoring invalid and duplicate ids.
 *
 * @param params - The query parameters to read (e.g. `?category=1&publisher=2`).
 * @returns The parsed filters.
 */
export function parseFilters(params: URLSearchParams): GameFilters {
    return {
        categoryIds: parseIds(params.getAll(CATEGORY_PARAM)),
        publisherIds: parseIds(params.getAll(PUBLISHER_PARAM)),
    };
}

/**
 * Serializes filters to query parameters, sorted and de-duplicated so equal
 * selections always produce the same URL.
 *
 * @param filters - The filters to serialize.
 * @returns Query parameters; empty when no filters are selected.
 */
export function filtersToSearchParams(filters: GameFilters): URLSearchParams {
    const params = new URLSearchParams();
    for (const id of parseIds(filters.categoryIds.map(String))) {
        params.append(CATEGORY_PARAM, String(id));
    }
    for (const id of parseIds(filters.publisherIds.map(String))) {
        params.append(PUBLISHER_PARAM, String(id));
    }
    return params;
}
