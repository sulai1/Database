
export type TableDefinition<T> = {
    [P in keyof T]: {
        type: string,
        primaryKey?: boolean,
        allowNull?: boolean,
        defaultValue?: string | number | boolean,
    }
}