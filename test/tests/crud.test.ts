import { beforeAll, test } from "@jest/globals";
import { Column, isStatusOk } from "s-api";
import { createDatabase } from "../..";

class CRUDModel {
    @Column({ type: "INTEGER", primaryKey: true, autoIncrement: true })
    declare id?: number;
    @Column({ type: "CHAR" })
    declare name: string;
    @Column({ type: "DATE", defaultValue: () => new Date().toISOString() })
    declare date: string;
    @Column({ type: "BOOLEAN" })
    declare active: boolean;
    @Column({ type: "DATE", defaultValue: () => new Date().toISOString() })
    declare createdAt?: string;
    @Column({ type: "DATE", defaultValue: () => new Date().toISOString() })
    declare updatedAt?: string;
}

const db = createDatabase({
    tables: { CRUDModel },
    logging: false,
    storage: ":memory:",
    database: "crud_test",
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
    await db.tables.CRUDModel.create([
        { id: 1, active: true, date: "2024-01-01", name: "test1" },
        { id: 2, active: true, date: "2024-01-02", name: "test2" },
        { id: 3, active: false, date: "2024-01-03", name: "test3" },
    ]);
});

afterEach(async () => {
    await db.tables.CRUDModel.delete([]);
});

test("Should create a new row", async () => {
    const res = await db.tables.CRUDModel.create([{ active: true, date: "2024-01-04", name: "test4" }]);
    if (isStatusOk(res)) {
        expect(res.data.affectedRows).toBe(1);
    }
    const retrieved = await db.tables.CRUDModel.find({ where: [{ op: "=", left: "id", right: { value: 4 } }] });
    if (isStatusOk(retrieved)) {
        const model = retrieved.data[0];
        expect(model.id).toBe(4);
        expect(model.active).toBeTruthy();
        expect(model.name).toBe("test4");
        expect(model.createdAt).toBeDefined();
        expect(model.updatedAt).toBeDefined();
        expect(typeof model.date).toBe("string");
        if (typeof model.date === "string") {
            expect(new Date(model.date).toISOString()).toBe(new Date("2024-01-04").toISOString());
        }
    }
});

test("it should update a row", async () => {
    const res = await db.tables.CRUDModel.update({
        value: {
            active: false,
            date: "2024-01-05",
            name: "test5"
        },
        where: [{ op: "=", left: "id", right: { value: 1 } }]
    })
    expect(res.success).toBeTruthy();
    if (isStatusOk(res)) {
        expect(res.data.affectedRows).toBe(1);
    }
    const retrieved = await db.tables.CRUDModel.find({ where: [{ op: "=", left: "id", right: { value: 1 } }] });
    if (isStatusOk(retrieved)) {
        const model = retrieved.data[0];
        expect(model.id).toBe(1);
        expect(model.active).toBeFalsy();
        expect(model.name).toBe("test5");
        if (typeof model.date === "string") {
            expect(new Date(model.date).toISOString()).toBe(new Date("2024-01-05").toISOString());
        }
    }
});

test("it should bulk update rows", async () => {
    const res = await db.tables.CRUDModel.update({
        value: {
            active: false,
        },
        where: [{ op: "=", left: "active", right: { value: true } }]
    })
    expect(res.success).toBeTruthy();
    if (isStatusOk(res)) {
        expect(res.data.affectedRows).toBe(2);
    }
    const retrieved = await db.tables.CRUDModel.find({ where: [{ left: "active", op: "=", right: { value: false } }] });
    if (isStatusOk(retrieved)) {
        expect(retrieved.data.length).toBe(3);
    } else {
        throw new Error("Failed to retrieve updated rows");
    }
});

test("it should delete a row", async () => {
    const res = await db.tables.CRUDModel.delete([{ op: "=", left: "id", right: { value: 1 } }]);
    expect(res.success).toBeTruthy();
    if (isStatusOk(res)) {
        expect(res.data.affectedRows).toBe(1);
    }
    const retrieved = await db.tables.CRUDModel.find({ where: [{ op: "=", left: "id", right: { value: 1 } }] });
    if (isStatusOk(retrieved)) {
        expect(retrieved.data.length).toBe(0);
    } else {
        throw new Error("Failed to retrieve updated rows");
    }
});

test("it should bulk delete rows", async () => {
    const res = await db.tables.CRUDModel.delete([{ op: "=", left: "active", right: { value: true } }]);
    expect(res.success).toBeTruthy();
    if (isStatusOk(res)) {
        expect(res.data.affectedRows).toBe(2);
    }
    const retrieved = await db.tables.CRUDModel.find({ where: [{ op: "=", left: "active", right: { value: true } }] });
    if (isStatusOk(retrieved)) {
        expect(retrieved.data.length).toBe(0);
    } else {
        throw new Error("Failed to retrieve updated rows");
    }
});
