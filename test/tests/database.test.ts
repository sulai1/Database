import { isStatusOk } from "s-api";
import { createDatabase } from "../../src/database";


import { Column } from 's-api';

export class DatabaseTestModel {

    @Column({ dataType: "INTEGER", primaryKey: true, autoIncrement: true })
    declare id?: number;

    @Column({ dataType: "STRING", allowNull: false })
    declare name: string;

    @Column({ dataType: "DATE", allowNull: false, defaultValue: () => new Date().toISOString() })
    declare createdAt?: string;

    @Column({ dataType: "INTEGER", allowNull: false, precision: 0, defaultValue: () => 0 })
    declare sort?: number;

    @Column({ dataType: "STRING", length: 16, allowNull: true })
    declare type?: string | null;
}


test("Should connect to postgres on localhost", async () => {
    const db = createDatabase({
        models: { "TestModel": DatabaseTestModel },
        storage: ":memory:",
        database: "database_test",
        logging: false,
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
    await db.close();
});