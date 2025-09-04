import { ModelStatic } from "@sequelize/core";
import { Column, SelectFunctionDefinitions, Table } from "s-api";
import DefaultDatabase from "../../src/defaultDatabase";
import { FunctionImplementation, SequelizeFunctionImpl } from "../../src/query/FunctionImplementation";
@Table("Test")
class Test {
    @Column({ type: "STRING", primaryKey: true, field: "a" })
    a!: string;
    @Column({ type: "INTEGER", field: "b" })
    b!: number;
}

describe("SequelizeFunctionImpl", () => {
    let dbpg: DefaultDatabase;
    beforeAll(async () => {
        dbpg = new DefaultDatabase({
            database: "datev_ak",
            user: "postgres",
            password: "sbg631587",
            tables: { Test: Test },
            port: 5432,
            host: "localhost",
        })
        await dbpg.connect();

    });
    it("should implement functions", () => {
        const fi: FunctionImplementation<SelectFunctionDefinitions, ModelStatic> = new SequelizeFunctionImpl(dbpg.sequelize.dialect)
        const model = dbpg.sequelize.models.get("Test");
        if (!model) throw new Error("Model not defined");

        expect(fi.getValue(model, "a", {}, {}).text).toBe(`"Test"."a"`);
        expect(fi.getValue(model, { value: "a" }, {}, {}).text).toBe(`'a'`);
        expect(fi.getValue(model, { value: 1.7 }, {}, {}).text).toBe(`1.7`);

        expect(fi.getValue(model, { function: "-", params: ["a", { value: 1 }] }, {}, {}).text).toBe(`("Test"."a" - 1)`);
        expect(fi.getValue(model, { function: "+", params: ["a", { value: 1 }] }, {}, {}).text).toBe(`("Test"."a" + 1)`);
        expect(fi.getValue(model, { function: "round", params: [{ value: 1.7 }, { value: 2 }] }, {}, {}).text).toBe(`round(1.7, 2)`);
    });
});