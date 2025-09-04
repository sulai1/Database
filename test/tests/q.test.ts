
import { beforeAll, afterAll } from "@jest/globals";
import { Column, isStatusOk } from "s-api";
import { createDatabase } from "../..";


export class Article {
    @Column({ type: "STRING", primaryKey: true, allowNull: false })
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
    @Column({ type: "INTEGER", allowNull: false })
    declare visits: number;
    @Column({ type: "DATE", allowNull: false })
    declare createdAt?: string;
    @Column({ type: "DATE", allowNull: false })
    declare updatedAt?: string;
};

const db = createDatabase({
    createDatabase: true,
    tables: { Article },
    logging: false,
    storage: ":memory:"
})


beforeAll(async () => {
    await db.connect();
    await db.sync();
    const res = await db.tables.Article.create(
        {
            id: "1",
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            title: "Test Article",
            subtitle: "Test Subtitle",
            description: "Test Description",
            body: "Test Body",
            type: "markdown",
            ownerId: "1",
            visits: 0,
        }
    );
    expect(res.affectedRows).toBe(1);
});

afterAll(async () => {

    await db.tables.Article.delete([]);
    await db.close();
    return;
});

describe("Article CRUD", () => {
    it("should find an article", async () => {
        const article = await db.tables.Article.find({
            attributes: { a: "id" },
            limit: 10,
            orderBy: [["id", "asc"]]
        });
        expect(article.length).toBe(1);
    });
});