import Sequelize from "@sequelize/core";
import { Column, FunctionDefinition, SelectFunctionDefinitions, Table } from "s-api";
import { defineModel } from "../../src/database";
import DefaultDatabase from "../../src/defaultDatabase";
import { SequelizeQueryInterface } from "../../src/query";

@Table("TestModel")
class Test {
    @Column({ type: "INTEGER", primaryKey: true, field: "id" })
    declare Id: number;
    @Column({ type: "STRING", primaryKey: true, field: "name" })
    declare Name: string;
    @Column({ type: "DATE", allowNull: false })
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

let qiPg: SequelizeQueryInterface<SelectFunctionDefinitions & { "test": FunctionDefinition<readonly [any, any], any, "test"> }>;
let qiSqlite3: SequelizeQueryInterface<SelectFunctionDefinitions & { "test": FunctionDefinition<readonly [any, any], any, "test"> }>;
let sequelize: Sequelize;
beforeAll(async () => {
    await db.connect();
    await dbpg.connect();
    qiSqlite3 = new SequelizeQueryInterface(db.sequelize,)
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
                Id: { function: "*", params: [{ function: "sum", params: ["Id"] }, { value: 2 }] },
                Name: "Name"
            },
            where: [
                { function: "~", params: ["Name", { value: "asd" }] },
                { function: "not", params: [{ function: "in", params: ["Name", { value: ["asd", "asd"] }] }] }
            ],
        });
        expect(query.query).toEqual("SELECT (sum(CAST(`TestModel`.`id` AS INTEGER)) * 2) AS \"Id\", `TestModel`.`name` AS \"Name\" FROM `TestModel` WHERE `TestModel`.`name` ~ 'asd' AND NOT(`TestModel`.`name` IN (`asd`, `asd`)) GROUP BY `TestModel`.`name`;");
    });
    test("postgres should create a select query and use actual table columns", () => {
        const model = defineModel("TestModel", Test, sequelize);
        const query = qiPg.queryBuilder.selectQuery<Test, Test>(model, {
            attributes: {
                createdAt: { function: "concat", params: ["createdAt", { value: " " }, { value: "asd" }] },
                Id: { function: "test", params: [{ function: "max", params: ["createdAt"] }, { value: 2 }] },
                Name: "Name",
            },
            where: [
                { function: "~", params: ["Name", { value: "asd" }] },
                { function: "not", params: [{ function: "in", params: ["Name", { value: ["asd", "asd"] }] }] },
                { function: "between", params: ["Id", { value: 0 }, { value: 9999 }] },
                { function: "not", params: [{ function: "between", params: ["Id", { value: 0 }, { value: 9999 }] }] }
            ],
        });
        expect(query.query).toEqual(`SELECT "TestModel"."createdAt" || ' ' || 'asd' AS "createdAt", test(max("TestModel"."createdAt"), 2) AS "Id", "TestModel"."name" AS "Name" FROM "TestModel" WHERE "TestModel"."name" ~ 'asd' AND NOT("TestModel"."name" IN (ARRAY['asd','asd']::VARCHAR(255)[])) AND CAST("TestModel"."id" AS INTEGER) BETWEEN 0 AND 9999 AND NOT(CAST("TestModel"."id" AS INTEGER) BETWEEN 0 AND 9999) GROUP BY "TestModel"."name";`);
    });
    test("postgres should allow to select values if they are strings", () => {
        const model = defineModel("TestModel", Test, sequelize);
        const query = qiPg.queryBuilder.selectQuery<Test, { Name: string, Id: number }>(model, {
            attributes: {
                Name: { function: "concat", params: [{ value: "asd" }, { value: "asd" }] },
                Id: { value: 1 },
            },
        });
        expect(query.query).toEqual(`SELECT 'asd' || 'asd' AS "Name", 1 AS "Id" FROM "TestModel";`);
    });
});