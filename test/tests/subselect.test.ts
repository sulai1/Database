import { beforeAll, expect } from "@jest/globals";
import { Column, isStatusOk } from "s-api";
import { BaseError } from "../../../common";
import { createDatabase } from "../../src/database";
import { SubSelectModel, testRows } from "../params/subselect.params";

const pgConfig = {
    user: "postgres",
    host: "localhost",
    password: "sbg631587",
    port: 5432,
}

const dbName = "test";
const db = createDatabase({ ...pgConfig, database: dbName, models: { SubSelectModel }, logging: false });
beforeAll(async () => {
    await db.connect()
    await db.sync();
    const res = await db.tables.SubSelectModel.create(testRows);
    if (isStatusOk(res)) {
        expect(res.data.affectedRows).toBe(testRows.length);
    } else {
        throw new BaseError(res.error.message, { cause: res.error });
    }
}, 10000);

afterAll(async () => {
    await db.tables.SubSelectModel.delete([]);
    await db.close();
}, 10000);


describe("Subselect", () => {
    test("Should return correct type", async () => {
        const res = await db.tables.SubSelectModel.find({
            attributes: {
                c: { aggregate: "count", column: "name" },
                s: { aggregate: "sum", column: "id" },
            }
        });
        if (isStatusOk(res)) {
            expect(res.data).toHaveLength(1);
        }
    });
});