import { isStatusOk } from "s-api";
import { createDatabase } from "../src/database";
import { TestModel } from "./testModel";

const pgConfig = {
    user: "postgres",
    host: "localhost",
    password: "sbg631587",
    port: 5432,
}

test("Should connect", async () => {
    const db = createDatabase({
        models: { "TestModel": TestModel },
        ...pgConfig, database: "test"
    });
    await db.connect();
    await db.sync();
    const r = await db.tables.TestModel.create([{ name: "test123", createdAt: new Date().toISOString() }]);
    if (isStatusOk(r)) {
        expect(r.data.affectedRows).toBe(1);
    } else {
        fail(r.error.message);
    }
    const res = await db.query("SELECT * FROM \"TestModels\" where name='test123'");
    expect(res[0].name).toBe("test123");
    const deleted = await db.tables.TestModel.delete([{ left: "name", op: "=", right: { value: "test123" } }]);
    if (isStatusOk(deleted)) {
        expect(deleted.data.affectedRows).toBe(1);
    }
    else {
        fail(deleted.error.message);
    }
});