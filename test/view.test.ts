
import { afterAll, beforeAll } from "@jest/globals";
import { Column, isStatusOk } from "s-api";
import { createDatabase } from "../src/database";


class A {
    @Column({ dataType: "STRING" })
    declare a: string
    @Column({ dataType: "INTEGER" })
    declare b: number
}

class B {
    @Column({ dataType: "INTEGER" })
    declare b: number
    @Column({ dataType: "STRING" })
    declare c: string
}

const db = createDatabase({
    createDatabase: true,
    models: { A, B },
    views: {
        test: { a: "A", b: "B" },
        test2: { a: "B", b: "B" }
    },
    storage: ":memory:",
    logging: console.log,
})

beforeAll(async () => {
    await db.connect();
    await db.sync();
    await db.tables.A.create([{ a: "a1", b: 1 }]);
    await db.tables.B.create([{ b: 1, c: "c1" }]);

    await db.tables.A.create([{ a: "a2", b: 2 }]);
    await db.tables.B.create([{ b: 2, c: "c2" }]);
});

afterAll(async () => {
    await db.tables.A.delete({});
    await db.tables.B.delete({});
    await db.close();
});

describe("view", () => {
    test("join of two tables", async () => {
        const res = await db.views.test.find({
            attributes: ["a_a", "a_b", "b_c"],
            where: [{ left: "a_b", op: "=", right: "b_b" }]
        });
        expect(isStatusOk(res)).toBeTruthy();
        if (!isStatusOk(res)) fail();
        expect(res.data).toEqual([
            { a_a: "a1", a_b: 1, b_c: "c1" },
            { a_a: "a2", a_b: 2, b_c: "c2" }
        ]);
    });
    test("join tables with it self", async () => {
        const res = await db.views.test2.find({
            attributes: {
                "a_b": "a_b",
                "a_c": "a_c",
                "b_b": "b_b",
                "b_c": "b_c"
            },
            where: [{ left: "a_b", op: "=", right: "b_b" }]
        });
        expect(isStatusOk(res)).toBeTruthy();
        if (!isStatusOk(res)) fail();
        expect(res.data).toEqual([
            { a_c: "c1", a_b: 1, b_c: "c1", b_b: 1 },
            { a_c: "c2", a_b: 2, b_c: "c2", b_b: 2 }
        ]);
    });
});
