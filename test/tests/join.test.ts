
import { afterAll, beforeAll } from "@jest/globals";
import { Column } from "s-api";
import { createDatabase } from "../..";


class A {
    @Column({ type: "STRING" })
    declare a: string
    @Column({ type: "INTEGER" })
    declare b: number
}

class B {
    @Column({ type: "INTEGER" })
    declare b: number
    @Column({ type: "STRING" })
    declare c: string
}

const db = createDatabase({
    createDatabase: true,
    tables: { A, B },
    storage: ":memory:",
    logging: false,
})

beforeAll(async () => {
    await db.connect();
    await db.sync();
    await db.tables.A.create(...[{ a: "a1", b: 1 }]);
    await db.tables.B.create(...[{ b: 1, c: "c1" }]);
    await db.tables.A.create(...[{ a: "a2", b: 2 }]);
    await db.tables.B.create(...[{ b: 2, c: "c2" }]);
});

afterAll(async () => {
    await db.tables.A.delete({ where: [] });
    await db.tables.B.delete({ where: [] });
    await db.close();
});

describe("join", () => {
    test("join of two tables", async () => {
        const test1 = db.join("test1", { a: "A", b: "B" });
        const res = await test1.find({
            attributes: {
                a_a: "a_a",
                a_b: "a_b",
                b_c: "b_c"
            },
            where: [{ function: "=", params: ["a_b", "b_b"] }],
        });
        expect(res).toEqual([
            { "a_a": "a1", "a_b": 1, "b_c": "c1" },
            { "a_a": "a2", "a_b": 2, "b_c": "c2" }
        ]);
    });
    test("join tables with it self", async () => {
        const test2 = db.join("test2", { a: "B", b: "B" });

        const res = await test2.find({
            attributes: {
                a_c: "a_c",
                a_b: "a_b",
                b_c: "b_c",
                b_b: "b_b"
            },
            where: [{ function: "=", params: ["a_b", "b_b"] }],
        });
        expect(res).toEqual([
            { "a_c": "c1", "a_b": 1, "b_c": "c1", "b_b": 1 },
            { "a_c": "c2", "a_b": 2, "b_c": "c2", "b_b": 2 }
        ]);
    });
});
