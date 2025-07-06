import Sequelize from "@sequelize/core";
import { Column, Table } from "s-api";
import { defineModel } from "../../src/database";
import DefaultDatabase from "../../src/defaultDatabase";
import { SequelizeQueryInterface } from "../../src/query";

@Table("TestModel")
class Test {
    @Column({ type: "INTEGER", primaryKey: true, field: "id" })
    declare Id: number;
    @Column({ type: "STRING", primaryKey: true, field: "name" })
    declare Name: string;
    @Column({ type: "DATE", allowNull: false, defaultValue: () => new Date().toISOString() })
    declare createdAt?: string;

}

const dbpg = new DefaultDatabase({
    createDatabase: true,
    database: "test",
    user: "postgres",
    password: "sbg631587",
    tables: { Test: Test },
    port: 5432,
    host: "localhost",
})

const db = new DefaultDatabase({
    storage: ":memory:",
    tables: { Test },
})

let qiPg: SequelizeQueryInterface;
let qiSqlite3: SequelizeQueryInterface;
let sequelize: Sequelize;
beforeAll(async () => {
    await db.connect();
    await dbpg.connect();
    qiSqlite3 = new SequelizeQueryInterface(db.sequelize)
    qiPg = new SequelizeQueryInterface(dbpg.sequelize);

    sequelize = db.sequelize;
});

afterAll(async () => {
    await db.close();
    await dbpg.close();
});

describe("SequelizeQueryInterface", () => {
    test("sqlite  should create a select query and use actual table columns", () => {
        const model = defineModel("TestModel", Test, sequelize);
        const query = qiSqlite3.queryBuilder.selectQuery<Test, Test>(model, {
            attributes: {
                Id: { function: "*", params: [{ aggregate: "sum", column: "Id" }, { value: 2 }] },
                Name: "Name",
            },
            where: [
                { left: "Name", op: "~", right: { value: "asd" } },
                { left: "Name", op: "not", right: { value: ["asd", "asd"] } }
            ],
        });
        expect(query.query).toEqual("SELECT CAST(`sum`(`id`) AS INTEGER) * 2 AS `Id`, `name` AS `Name` FROM `TestModel` WHERE `TestModel`.`name` ~ 'asd' AND NOT (`TestModel`.`name` IN ('asd', 'asd')) GROUP BY `name`;");
    });
    test("postgres should create a select query and use actual table columns", () => {
        const model = defineModel("TestModel", Test, sequelize);
        const query = qiPg.queryBuilder.selectQuery<Test, Test>(model, {
            attributes: {
                createdAt: { function: "||", params: ["createdAt", { value: " " }, { value: "asd" }] },
                Id: { function: "test", params: [{ aggregate: "max", column: "createdAt" }, { value: 2 }] },
                Name: "Name",
            },
            where: [
                { left: "Name", op: "~", right: { value: "asd" } },
                { left: "Name", op: "not", right: { value: ["asd", "asd"] } },
                { left: "Id", op: "between", right: ["Id", { value: 9999 }] },
                { not: { left: "Id", op: "between", right: ["Id", { value: 9999 }] } }
            ],
        });
        expect(query.query).toEqual(`SELECT "createdAt" || ' ' || 'asd' AS "createdAt", test("max"("createdAt"), 2) AS "Id", "name" AS "Name" FROM "TestModel" WHERE "TestModel"."name" ~ 'asd' AND NOT ("TestModel"."name" IN ('asd', 'asd')) AND (CAST("TestModel"."id" AS INTEGER) BETWEEN CAST("TestModel"."id" AS INTEGER) AND 9999) AND (NOT (CAST("TestModel"."id" AS INTEGER) BETWEEN CAST("TestModel"."id" AS INTEGER) AND 9999)) GROUP BY "name";`);
    });
    test("postgres should allow to select values if they are strings", () => {
        const model = defineModel("TestModel", Test, sequelize);
        const query = qiPg.queryBuilder.selectQuery<Test, { Name: string, Id: number }>(model, {
            attributes: {
                Name: { value: "asd" },
                Id: { value: 1.0 },
            },
        });
        expect(query.query).toEqual(`SELECT 'asd' AS "Name", 1 AS "Id" FROM "TestModel";`);
    });
});