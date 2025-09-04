import { afterAll, beforeAll, expect, test } from "@jest/globals";
import { BaseError } from "../../../common";
import { createDatabase } from "../../src";
import { testRows, tests } from "../params/find.params";
import { TestModel } from "./../testModel";

const pgConfig = {
    user: "postgres",
    host: "localhost",
    password: "sbg631587",
    port: 5432,
}
const dbName = "test";

const db = createDatabase({ ...pgConfig, database: dbName, logging: false, tables: { TestModel } });
beforeAll(async () => {
    await db.connect()
    await db.sync();
    const res = await db.tables.TestModel.create(...testRows);
    expect(res.affectedRows).toBe(testRows.length);
}, 10000);

afterAll(async () => {
    const res = await db.tables.TestModel.delete([]);
    expect(res.affectedRows).toBe(testRows.length);
    await db.close();
}, 10000);

describe("Find Tests", () => {
    test("Should return correct type", async () => {
        const res = await db.tables.TestModel.find({
            attributes: {
                y: { function: "min", params: ["id"] },
                c: { function: "count", params: ["createdAt"] },
                s: { function: "cast", params: [{ function: "sum", params: ["id"] }, { value: "INTEGER" }] },
            }
        });
        expect(res).toHaveLength(1);


        // to enshure that typescrript infers the correct type at compile time
        const dtype = res[0];
        // but also at runtime
        expect(typeof dtype.y).toBe("number");
        expect(typeof dtype.c).toBe("string");
        expect(typeof dtype.s).toBe("number");
    });

    for (const key in tests) {

        test(key, async () => {
            const t = tests[key];
            if (!t.options) throw new BaseError("Test not found");
            const res = await db.tables.TestModel.find(t.options);
            expect(res.length).toBe(t.rows);
            if (!t.expected) return;
            for (const val of t.expected) {
                const x = res[val.index] as any;
                if (x && val.field in x) {
                    if (val.f) {
                        expect(val.f(x[val.field])).toBe(val.f(val.value));
                    } else {
                        expect(x[val.field]).toBe(val.value);
                    }
                }
            }
        })
    }
});