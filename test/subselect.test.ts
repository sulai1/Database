import { beforeAll, expect } from "@jest/globals";
import { isStatusOk } from "s-api";
import { BaseError } from "../../common";
import { createDatabase } from "../src/database";
import { testRows } from "./find.params";
import { TestModel } from "./testModel";

const pgConfig = {
    user: "postgres",
    host: "localhost",
    password: "sbg631587",
    port: 5432,
}
const dbName = "test";
const db = createDatabase({ ...pgConfig, database: dbName, models: { TestModel } });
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

describe("Subselect", () => {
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
        }
    });
});