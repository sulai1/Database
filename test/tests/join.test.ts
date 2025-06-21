
import { afterAll, beforeAll } from "@jest/globals";
import { Column, isStatusOk } from "s-api";
import { createDatabase } from "../..";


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
    storage: ":memory:",
    logging: false,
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

describe("join", () => {
    test("join of two tables", async () => {
        const test1 = db.join("test1", { a: "A", b: "B" });
        const res = await test1.find({
            attributes: ["a_a", "a_b", "b_c"],
            where: [{ left: "a_b", op: "=", right: "b_b" }],
        });
        expect(isStatusOk(res)).toBeTruthy();
        if (!isStatusOk(res)) throw new Error(res.error.message);
        expect(res.data).toEqual([
            { "a_a": "a1", "a_b": 1, "b_c": "c1" },
            { "a_a": "a2", "a_b": 2, "b_c": "c2" }
        ]);
    });
    test("join tables with it self", async () => {
        const test2 = db.join("test2", { a: "B", b: "B" });

        const res = await test2.find({
            where: [{ left: "a_b", op: "=", right: "b_b" }],
        });
        if (res.success) {
            res.data
        }
        expect(isStatusOk(res)).toBeTruthy();
        if (!isStatusOk(res)) throw new Error(res.error.message);
        expect(res.data).toEqual([
            { "a_c": "c1", "a_b": 1, "b_c": "c1", "b_b": 1 },
            { "a_c": "c2", "a_b": 2, "b_c": "c2", "b_b": 2 }
        ]);
    });
});
