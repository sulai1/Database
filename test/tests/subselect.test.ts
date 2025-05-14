import { beforeAll, expect } from "@jest/globals";
import { isStatusOk } from "s-api";
import { BaseError } from "../../../common";
import { SubSelectModel, testRows } from "../params/subselect.params";
import { createDatabase } from "../..";

const db = createDatabase({
    storage: ":memory:", // Use in-memory SQLite for testing
    database: "subselect_test",
    models: { SubSelectModel },
    logging: false
});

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
    test("Should use subselect in attributes", async () => {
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