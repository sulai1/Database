
export type Bind = Record<string, string | number | boolean | object | Date | Array<string | number | boolean | Date | object>>;

export type BindOrReplacements = { [key: string]: unknown } | unknown[];
