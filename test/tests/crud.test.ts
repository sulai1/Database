import { beforeAll, test } from "@jest/globals";
import { Column, Table } from "s-api";
import DefaultDatabase from "../../src/defaultDatabase";

@Table("CRUDModel")
class CRUDModel {
    @Column({ type: "INTEGER", primaryKey: true, autoIncrement: true })
    declare id?: number;
    @Column({ type: "CHAR" })
    declare name: string;
    @Column({ type: "DATE" })
    declare date: string;
    @Column({ type: "DATE" })
    declare createdAt?: string;
    @Column({ type: "DATE" })
    declare updatedAt?: string;
}

const db = new DefaultDatabase({
    tables: { CRUDModel },
    logging: false,
    storage: ":memory:",
    database: "crud_test",
    createDatabase: true
});
beforeAll(async () => {
    await db.connect();
    await db.sync();
});

afterAll(async () => {
    await db.tables.CRUDModel.delete([]);
    await db.close();
});

beforeEach(async () => {
    await db.tables.CRUDModel.create(...[
        { id: 1, date: "2024-01-01", name: "test1" },
        { id: 2, date: "2024-01-02", name: "test2" },
        { id: 3, date: "2024-01-03", name: "test3" },
    ]);
});

afterEach(async () => {
    await db.tables.CRUDModel.delete([]);
});

test("Should create a new row", async () => {
    const res = await db.tables.CRUDModel.create(...[{ date: "2024-01-04", name: "test4" }]);
    expect(res.affectedRows).toBe(1);
    const retrieved = await db.tables.CRUDModel.find({
        attributes: {
            id: "id",
            date: "date",
            name: "name",
            createdAt: "createdAt",
            updatedAt: "updatedAt"
        },
        where: [{ function: "=", params: ["id", { value: 4 }] }]
    });
    const model = retrieved[0];
    expect(model.id).toBe(4);
    expect(model.name).toBe("test4");
    expect(model.createdAt).toBeDefined();
    expect(model.updatedAt).toBeDefined();
    expect(typeof model.date).toBe("string");
    if (typeof model.date === "string") {
        expect(new Date(model.date).toISOString()).toBe(new Date("2024-01-04").toISOString());
    }
});

test("it should update a row", async () => {
    const res = await db.tables.CRUDModel.update({
        value: {
            date: "2024-01-05",
            name: "test5"
        },
        where: [{ function: "=", params: ["id", { value: 1 }] }]
    })
    expect(res.affectedRows).toBe(1);
    const retrieved = await db.tables.CRUDModel.find({
        attributes: {
            id: "id",
            date: "date",
            name: "name",
            createdAt: "createdAt",
            updatedAt: "updatedAt"
        },
        where: [{ function: "=", params: ["id", { value: 1 }] }]
    });
    const model = retrieved[0];
    expect(model.id).toBe(1);
    expect(model.active).toBeFalsy();
    expect(model.name).toBe("test5");
    if (typeof model.date === "string") {
        expect(new Date(model.date).toISOString()).toBe(new Date("2024-01-05").toISOString());
    }
});

test("it should bulk update rows", async () => {
    const res = await db.tables.CRUDModel.update({
        value: {
            name: "false",
        },
        where: [{ function: "=", params: ["name", { value: "test1" }] }]
    })
    expect(res.affectedRows).toBe(1);
    const retrieved = await db.tables.CRUDModel.find({
        attributes: {
            id: "id",
            date: "date",
            name: "name",
            createdAt: "createdAt",
            updatedAt: "updatedAt"
        },
        where: [{ function: "=", params: ["name", { value: "false" }] }]
    });
    expect(retrieved.length).toBe(1);
});

test("it should delete a row", async () => {
    const res = await db.tables.CRUDModel.delete([{ function: "=", params: ["id", { value: 1 }] }]);
    expect(res.affectedRows).toBe(1);
    const retrieved = await db.tables.CRUDModel.find({
        attributes: {
            id: "id",
            date: "date",
            name: "name",
            createdAt: "createdAt",
            updatedAt: "updatedAt"
        },
        where: [{ function: "=", params: ["id", { value: 1 }] }]
    });
    expect(retrieved.length).toBe(0);
});

test("it should bulk delete rows", async () => {
    const res = await db.tables.CRUDModel.delete([{ function: "=", params: ["name", { value: "test1" }] }]);
    expect(res.affectedRows).toBeTruthy();
    expect(res.affectedRows).toBe(1);
    const retrieved = await db.tables.CRUDModel.find({
        attributes: {
            id: "id",
            date: "date",
            name: "name",
            createdAt: "createdAt",
            updatedAt: "updatedAt"
        },
        where: [{ function: "=", params: ["name", { value: "true" }] }]
    });
    expect(retrieved.length).toBe(0);
});
