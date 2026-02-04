import { InferCreationSchema, InferTableSchema, Repository, selectFunctionDefinitions, SelectFunctionDefinitions } from "s-core";
import { Database } from "../../src";
import { SqliteDialect } from "../../src/SqliteDialect";
import { EntitySchemaOptions } from "typeorm/entity-schema/EntitySchemaOptions";

const CrudModelSchema = {
    name: "CRUDModel",
    columns: {
        id: {
            type: Number,
            primary: true,
            generated: "increment",
            generatedType: "STORED",
        },
        name: {
            type: String,
        },
        date: {
            type: String,
        },
        createdAt: {
            type: Date,
            nullable: true,
            createDate: true,
        },
        updatedAt: {
            type: Date,
            nullable: true,
            updateDate: true,
        },
    },
} as const satisfies EntitySchemaOptions<any>;
const db = new Database({
    type: "sqlite",
    database: ":memory:",
    synchronize: true,
    functions: selectFunctionDefinitions,
    tables: { CRUDModel: CrudModelSchema },
    dialect: new SqliteDialect(selectFunctionDefinitions),
});
let repository: Repository<InferTableSchema<typeof CrudModelSchema>, SelectFunctionDefinitions, InferCreationSchema<typeof CrudModelSchema>, InferTableSchema<typeof CrudModelSchema>>;
beforeAll(async () => {
    await db.connect();
    repository = db.createRepository("CRUDModel");
});

afterAll(async () => {
    await db.close();
});

beforeEach(async () => {
    await repository.create({ date: "2024-01-01", name: "test1" });
});

afterEach(async () => {
    await db.delete("CRUDModel", []);
});

test("Should create a new row", async () => {
    const res = await db.insert("CRUDModel", [{ date: "2024-01-04", name: "test4" }]);
    expect(res[0]).toBeDefined();
    const retrieved = await db.find("CRUDModel", {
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
    expect(model.date).toBeInstanceOf(Date);
    if (typeof model.date === "string") {
        expect(new Date(model.date).toISOString()).toBe(new Date("2024-01-04").toISOString());
    }
});

test("it should update a row", async () => {
    const res = await db.update("CRUDModel",
        {
            date: "2024-01-05",
            name: "test5"
        },
        [{ function: "=", params: ["id", { value: 1 }] }]
    );
    const retrieved = await db.find("CRUDModel", {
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
    expect(model.name).toBe("test5");
    if (typeof model.date === "string") {
        expect(new Date(model.date).toISOString()).toBe(new Date("2024-01-05").toISOString());
    }
});

test("it should bulk update rows", async () => {
    const res = await db.update("CRUDModel",
        {
            name: "false",
        },
        [{ function: "=", params: ["name", { value: "test1" }] }]
    )
    const retrieved = await db.find("CRUDModel", {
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
    const res = await db.delete("CRUDModel", [{ function: "=", params: ["id", { value: 1 }] }]);
    const retrieved = await db.find("CRUDModel", {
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
    const res = await db.delete("CRUDModel", [{ function: "=", params: ["name", { value: "test1" }] }]);
    const retrieved = await db.find("CRUDModel", {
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
