import { describe, it, expect, beforeEach } from 'vitest';
import { createTestDatabase } from '../../db/test-helpers';
import { categories, publishers, games } from '../../db/schema';
import type { Database } from './db';
import {
    getAllCategories,
    getAllGames,
    getAllGameIds,
    getAllPublishers,
    getGameById,
    getGames,
} from './games';

async function seedGames(db: Database, count: number): Promise<void> {
    const [category] = await db
        .insert(categories)
        .values({ name: 'Strategy', description: 'cat' })
        .returning({ id: categories.id });
    const [publisher] = await db
        .insert(publishers)
        .values({ name: 'Pub One', description: 'pub' })
        .returning({ id: publishers.id });

    // Insert titles in reverse-alphabetical order to prove ordering is applied.
    for (let i = count; i >= 1; i--) {
        await db.insert(games).values({
            title: `Game ${String(i).padStart(2, '0')}`,
            description: `Description ${i}`,
            starRating: 4.2,
            categoryId: category.id,
            publisherId: publisher.id,
        });
    }
}

describe('games data-access helpers', () => {
    let db: Database;

    beforeEach(async () => {
        db = await createTestDatabase();
    });

    it('returns all games ordered by title', async () => {
        await seedGames(db, 3);
        const all = await getAllGames(db);
        expect(all.map((g) => g.title)).toEqual(['Game 01', 'Game 02', 'Game 03']);
        expect(all[0].category).toEqual({ id: expect.any(Number), name: 'Strategy' });
        expect(all[0].publisher).toEqual({ id: expect.any(Number), name: 'Pub One' });
    });

    it('returns all game ids ordered by title', async () => {
        await seedGames(db, 3);
        const ids = await getAllGameIds(db);
        const all = await getAllGames(db);
        expect(ids).toEqual(all.map((g) => g.id));
    });

    it('fetches a single game by id', async () => {
        await seedGames(db, 2);
        const ids = await getAllGameIds(db);
        const game = await getGameById(db, ids[0]);
        expect(game?.title).toBe('Game 01');
    });

    it('returns null for a non-existent game', async () => {
        await seedGames(db, 2);
        expect(await getGameById(db, 99999)).toBeNull();
    });
});

describe('filtering helpers', () => {
    let db: Database;
    let ids: { strategy: number; puzzle: number; action: number; pubA: number; pubB: number };

    beforeEach(async () => {
        db = await createTestDatabase();
        const cats = await db
            .insert(categories)
            .values([
                { name: 'Strategy', description: 'c' },
                { name: 'Puzzle', description: 'c' },
                { name: 'Action', description: 'c' },
            ])
            .returning({ id: categories.id });
        const pubs = await db
            .insert(publishers)
            .values([
                { name: 'Zeta Pub', description: 'p' },
                { name: 'Alpha Pub', description: 'p' },
            ])
            .returning({ id: publishers.id });
        ids = {
            strategy: cats[0].id,
            puzzle: cats[1].id,
            action: cats[2].id,
            pubA: pubs[0].id,
            pubB: pubs[1].id,
        };
        await db.insert(games).values([
            { title: 'Delta', description: 'd', categoryId: ids.strategy, publisherId: ids.pubA },
            { title: 'Alpha', description: 'd', categoryId: ids.puzzle, publisherId: ids.pubB },
            { title: 'Charlie', description: 'd', categoryId: ids.strategy, publisherId: ids.pubB },
            { title: 'Bravo', description: 'd', categoryId: ids.action, publisherId: ids.pubA },
        ]);
    });

    /**
     * Extracts the titles from a list of games, preserving order.
     *
     * @param list - Games (or any objects with a title).
     * @returns The titles in the same order.
     */
    const titles = (list: { title: string }[]): string[] => list.map((g) => g.title);

    it('returns every game ordered by title when no filters are given', async () => {
        expect(titles(await getGames(db))).toEqual(['Alpha', 'Bravo', 'Charlie', 'Delta']);
        expect(titles(await getGames(db, { categoryIds: [], publisherIds: [] }))).toEqual([
            'Alpha', 'Bravo', 'Charlie', 'Delta',
        ]);
    });

    it('filters by a single category', async () => {
        expect(titles(await getGames(db, { categoryIds: [ids.strategy] }))).toEqual(['Charlie', 'Delta']);
    });

    it('filters by multiple categories (any match)', async () => {
        const result = await getGames(db, { categoryIds: [ids.puzzle, ids.action] });
        expect(titles(result)).toEqual(['Alpha', 'Bravo']);
    });

    it('filters by publisher', async () => {
        const result = await getGames(db, { publisherIds: [ids.pubA] });
        expect(titles(result)).toEqual(['Bravo', 'Delta']);
        expect(result.every((g) => g.publisher?.id === ids.pubA)).toBe(true);
    });

    it('combines category and publisher filters', async () => {
        const result = await getGames(db, { categoryIds: [ids.strategy], publisherIds: [ids.pubB] });
        expect(titles(result)).toEqual(['Charlie']);
    });

    it('returns an empty list when nothing matches', async () => {
        expect(await getGames(db, { categoryIds: [ids.puzzle], publisherIds: [ids.pubA] })).toEqual([]);
    });

    it('lists categories and publishers ordered by name', async () => {
        expect((await getAllCategories(db)).map((c) => c.name)).toEqual(['Action', 'Puzzle', 'Strategy']);
        expect(await getAllPublishers(db)).toEqual([
            { id: ids.pubB, name: 'Alpha Pub' },
            { id: ids.pubA, name: 'Zeta Pub' },
        ]);
    });
});
