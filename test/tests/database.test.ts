import { Column, Table } from 's-api';
import DefaultDatabase from '../../src/defaultDatabase';

@Table("TestModel")
export class DatabaseTestModel {

    @Column({ type: "INTEGER", primaryKey: true, autoIncrement: true })
    declare id?: number;

    @Column({ type: "STRING", allowNull: false })
    declare name: string;

    @Column({ type: "DATE", allowNull: false })
    declare createdAt?: string;

    @Column({ type: "NUMERIC", allowNull: false, precision: 0 })
    declare sort?: number;

    @Column({ type: "JSON", length: 16, allowNull: true })
    declare type?: string | null;
}


test("Should connect to postgres on localhost", async () => {
    const db = new DefaultDatabase({
        tables: { "TestModel": DatabaseTestModel },
        storage: ":memory:",
        database: "database_test",
        logging: false,
    });
    await db.connect();
    await db.sync();
    const r = await db.tables.TestModel.create({
        id: 2221,
        sort: 1,
        type: "test",
        name: "test123",
        createdAt: new Date().toISOString()
    });
    expect(r.affectedRows).toBe(1);
    const res = await db.sequelize.query("SELECT * FROM \"TestModel\" where name='test123'") as [{ id: number, name: string, createdAt: string, sort: number, type: string | null }[], unknown];
    expect(res[0][0].name).toBe("test123");
    const deleted = await db.tables.TestModel.delete([{ function: "=", params: ["name", { value: "test123" }] }]);
    expect(deleted.affectedRows).toBe(1);
    await db.close();
});