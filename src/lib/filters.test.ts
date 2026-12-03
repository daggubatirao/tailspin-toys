import { describe, it, expect } from 'vitest';
import { filtersToSearchParams, matchesFilters, parseFilters, type GameFilters } from './filters';

describe('matchesFilters', () => {
    const filters: GameFilters = { categoryIds: [1, 2], publisherIds: [5] };

    it.each([
        { name: 'no filters selected', categoryId: 3, publisherId: 9, f: { categoryIds: [], publisherIds: [] }, expected: true },
        { name: 'any selected category matches (OR)', categoryId: 2, publisherId: 5, f: filters, expected: true },
        { name: 'category outside selection', categoryId: 3, publisherId: 5, f: filters, expected: false },
        { name: 'publisher outside selection (AND across groups)', categoryId: 1, publisherId: 6, f: filters, expected: false },
        { name: 'only category group active', categoryId: 1, publisherId: 9, f: { categoryIds: [1], publisherIds: [] }, expected: true },
        { name: 'null relation with active group', categoryId: null, publisherId: 5, f: filters, expected: false },
    ])('returns $expected when $name', ({ categoryId, publisherId, f, expected }) => {
        expect(matchesFilters(categoryId, publisherId, f)).toBe(expected);
    });
});

describe('parseFilters', () => {
    it('reads repeated params, ignoring invalid and duplicate ids', () => {
        const params = new URLSearchParams('category=3&category=1&category=abc&category=3&category=-2&category=0&publisher=7&publisher=1.5');
        expect(parseFilters(params)).toEqual({ categoryIds: [1, 3], publisherIds: [7] });
    });

    it('returns empty groups when no params are present', () => {
        expect(parseFilters(new URLSearchParams())).toEqual({ categoryIds: [], publisherIds: [] });
    });
});

describe('filtersToSearchParams', () => {
    it('serializes sorted, de-duplicated ids and round-trips through parseFilters', () => {
        const params = filtersToSearchParams({ categoryIds: [4, 2, 4], publisherIds: [1] });
        expect(params.toString()).toBe('category=2&category=4&publisher=1');
        expect(parseFilters(params)).toEqual({ categoryIds: [2, 4], publisherIds: [1] });
    });

    it('produces an empty query when no filters are selected', () => {
        expect(filtersToSearchParams({ categoryIds: [], publisherIds: [] }).toString()).toBe('');
    });
});
