
import { afterAll, beforeAll } from "@jest/globals";
import { Column } from "s-api";
import { createDatabase } from "../../src";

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

class V {
    @Column({ type: "STRING" })
    declare a: string
    @Column({ type: "INTEGER" })
    declare b: number
    @Column({ type: "STRING" })
    declare c: string
}

const db = createDatabase({
    createDatabase: true,
    tables: { A, B },
    views: {
        V: {
            model: V,
            from: `(
            select "A".a as a, "A".b as b, "B".c as c
            FROM "A" JOIN "B" ON "A".b = "B".b
)`
        },
    },
    storage: ":memory:",
    logging: console.log,
})

beforeAll(async () => {
    await db.connect();
    await db.sync();
    await db.tables.A.create({ a: "a1", b: 1 });
    await db.tables.B.create({ b: 1, c: "a1" });
    await db.tables.A.create({ a: "a2", b: 2 });
    await db.tables.B.create({ b: 2, c: "c2" });
});

afterAll(async () => {
    await db.tables.A.delete([]);
    await db.tables.B.delete([]);
    await db.close();
});

describe("view", () => {
    test("view of two tables", async () => {
        const res = await db.views.V.find({
            attributes: {
                a: "a", b: "b", c: "c"
            },
            where: [{ function: "=", params: ["a", "c"] }],
        })
        expect(res).toHaveLength(1);
        expect(res[0]).toEqual({ a: "a1", b: 1, c: "a1" });
    });

    test("join of view and table", async () => {
        const module = db.join("join", { v: "V", a: "A" })
        const res = await module.find({
            attributes: {
                "v_a": "v_a", "v_b": "v_b", "v_c": "v_c", "a_a": "a_a"
            },
            where: [{ function: "=", params: ["v_a", "a_a"] }],

        });
        expect(res).toHaveLength(2);
        expect(res[0]).toEqual({ v_a: "a1", v_b: 1, v_c: "a1", a_a: "a1" });
        expect(res[1]).toEqual({ v_a: "a2", v_b: 2, v_c: "c2", a_a: "a2" });
    });
});
