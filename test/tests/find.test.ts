import { beforeAll, afterAll, expect, test } from "@jest/globals";
import { isStatusOk } from "s-api";
import { createDatabase } from "../../src/database";
import { testRows, tests } from "../params/find.params";
import { TestModel } from "./../testModel";
import { BaseError } from "../../../common";

const pgConfig = {
    user: "postgres",
    host: "localhost",
    password: "sbg631587",
    port: 5432,
}
const dbName = "test";
const db = createDatabase({ ...pgConfig, database: dbName, logging: false, models: { TestModel } });
beforeAll(async () => {
    await db.connect()
    await db.sync();
    const res = await db.tables.TestModel.create(testRows);
    if (isStatusOk(res)) {
        expect(res.data.affectedRows).toBe(testRows.length);
    } else {
        throw new BaseError(res.error.message, { cause: res.error });
    }
}, 10000);

afterAll(async () => {
    const res = await db.tables.TestModel.delete([]);
    if (!isStatusOk(res)) {
        throw new BaseError(res.error.message, { cause: res.error });
    }
    const res2 = await db.tables.TestModel.find({});
    if (isStatusOk(res2)) {
        expect(res2.data).toHaveLength(0);
    } else {
        throw new BaseError(res2.error.message, { cause: res2.error });

    }
    await db.close();
}, 10000);

test("Should return correct type", async () => {
    const res = await db.tables.TestModel.find({
        attributes: {
            x: { aggregate: "max", column: "createdAt" },
            y: { aggregate: "min", column: "sort" },
            c: { aggregate: "count", column: "name" },
            s: { aggregate: "sum", column: "id" },
        }
    });
    if (isStatusOk(res)) {
        expect(res.data).toHaveLength(1);
        // to enshure that typescrript infers the correct type at compile time
        const dtype: { x?: string, y?: number, c: number, s: number } = res.data[0];
        // but also at runtime
        expect(typeof dtype.x).toBe("string");
        expect(typeof dtype.y).toBe("number");
        expect(typeof dtype.c).toBe("number");
        expect(typeof dtype.s).toBe("number");
    } else {
        throw new BaseError(res.error.message, { cause: res.error });
    }
});

for (const key in tests) {

    test(key, async () => {
        const t = tests[key];
        const res = await db.tables.TestModel.find(t.options);
        if (isStatusOk(res)) {
            expect(res.data.length).toBe(t.rows);
            if (!t.expected) return;
            for (const val of t.expected) {
                const x = res.data[val.index] as any;
                if (x && val.field in x) {
                    if (val.f) {
                        expect(val.f(x[val.field])).toBe(val.f(val.value));
                    } else {
                        expect(x[val.field]).toBe(val.value);
                    }
                }
            }
        } else {
            throw new BaseError(res.error.message, { cause: res.error });
        }
    })
}