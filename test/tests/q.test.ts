
import { beforeAll, afterAll } from "@jest/globals";
import { Column, isStatusOk } from "s-api";
import { createDatabase } from "../..";


export class Article {
    @Column({ type: "STRING", primaryKey: true, allowNull: false, defaultValue: () => crypto.randomUUID() })
    declare id?: string;
    @Column({ type: "STRING", allowNull: false })
    declare title: string;
    @Column({ type: "STRING" })
    declare subtitle: string;
    @Column({ type: "STRING" })
    declare description: string;
    @Column({ type: "STRING", })
    declare body: string;
    @Column({ type: "STRING", allowNull: false })
    declare type: "markdown";
    @Column({ type: "STRING", allowNull: false })
    declare ownerId: string;
    @Column({ type: "INTEGER", allowNull: false, defaultValue: () => 0 })
    declare visits: number;
    @Column({ type: "DATE", allowNull: false, defaultValue: () => new Date().toISOString() })
    declare createdAt?: string;
    @Column({ type: "DATE", allowNull: false, defaultValue: () => new Date().toISOString() })
    declare updatedAt?: string;
};

const db = createDatabase({
    createDatabase: true,
    models: { Article },
    logging: false,
    storage: ":memory:"
})


beforeAll(async () => {
    await db.connect();
    await db.sync();
    const res = await db.tables.Article.create([
        {
            title: "Test Article",
            subtitle: "Test Subtitle",
            description: "Test Description",
            body: "Test Body",
            type: "markdown",
            ownerId: "1",
            visits: 0
        }
    ]);
    if (isStatusOk(res)) {
        expect(res.data.affectedRows).toBe(1);
    }
    else {
        throw new Error(res.error.message);
    }
    return;
});

afterAll(async () => {
    await db.tables.Article.delete([]);
    await db.close();
    return;
});

describe("Article CRUD", () => {
    it("should find an article", async () => {
        const article = await db.tables.Article.find({ attributes: { a: "id" }, limit: 10, order: [["a", "ASC"]] });
        expect(isStatusOk(article)).toBeTruthy();
        if (isStatusOk(article)) {
            expect(article.data.length).toBe(1);
        }
    });
});