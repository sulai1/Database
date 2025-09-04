import fs from 'fs/promises';
import path from 'path';
import { Client } from 'pg';
import { Database } from '../database';
import { createDatabase } from '..';

/*
Simple CLI usage:
  ts-node generate_models.ts --outDir=./generated --schema=public --decoratorImport=../decorators

Environment variables used if not provided as flags:
  PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE

Notes:
- Creation models make properties optional only when a column_default exists.
- Decorator import path can be configured via --decoratorImport (default: 'decorators').
*/

type ColumnInfo = {
    column_name: string;
    is_nullable: 'YES' | 'NO';
    data_type: string;
    udt_name: string | null;
    column_default: string | null;
    character_maximum_length: number | null;
    numeric_precision: number | null;
    numeric_scale: number | null;
};

function parseArgs() {
    const args = process.argv.slice(2);
    const out: Record<string, string> = {};
    for (let i = 0; i < args.length; i++) {
        const a = args[i];
        if (a.startsWith('--')) {
            const arg = a.replace(/^--/, '');
            const [key, value] = arg.split('=');
            out[key] = value || 'true';
        }
    }
    return out;
}

function toPascalCase(s: string) {
    return s
        .replace(/(^|[_\-\s])+([a-z0-9])/gi, (_, __, c) => c.toUpperCase())
        .replace(/[^A-Za-z0-9]/g, '');
}

function toCamelCase(s: string) {
    const p = toPascalCase(s);
    return p.charAt(0).toLowerCase() + p.slice(1);
}

function mapPostgresTypeToTs(data_type: string, udt_name: string | null): string {
    const t = data_type.toLowerCase();
    if (t.includes('integer') || t === 'smallint' || t === 'bigint' || t === 'serial' || t === 'bigserial') return 'number';
    if (t === 'numeric' || t === 'decimal' || t === 'real' || t === 'double precision') return 'number';
    if (t === 'boolean') return 'boolean';
    if (t === 'text' || t.includes('char') || t === 'character varying' || t === 'character') return 'string';
    if (t === 'date' || t.includes('timestamp') || t === 'timestamp with time zone' || t === 'timestamp without time zone') return 'Date';
    if (t === 'time' || t === 'time without time zone' || t === 'time with time zone') return 'string';
    if (t === 'json' || t === 'jsonb') return 'any';
    if (t === 'uuid') return 'string';
    if (t === 'bytea') return 'Buffer';
    // arrays reported via udt_name ending with []
    if (udt_name && udt_name.endsWith('[]')) {
        const base = udt_name.replace(/\[\]$/, '');
        // map some common base types
        if (base === '_int4' || base === 'int4') return 'number[]';
        if (base === '_text' || base === 'text') return 'string[]';
        return 'any[]';
    }
    // fallback
    return 'any';
}

async function getTables(client: Database, schema: string) {
    const q = `
		SELECT table_name, table_type
		FROM information_schema.tables
		WHERE table_schema = $1
		  AND table_type IN ('BASE TABLE', 'VIEW')
		ORDER BY table_name;
	`;
    const res = await client.query(q, { bind: [schema] });
    return res.rows as { table_name: string; table_type: string }[];
}

async function getColumns(client: Database, schema: string, table: string) {
    const q = `
		SELECT column_name, is_nullable, data_type, udt_name, column_default,
		       character_maximum_length, numeric_precision, numeric_scale
		FROM information_schema.columns
		WHERE table_schema = $1
		  AND table_name = $2
		ORDER BY ordinal_position;
	`;
    const res = await client.query(q, { bind: [schema, table] });
    return res.rows as ColumnInfo[];
}

async function getPrimaryKeys(client: Database, schema: string, table: string) {
    const q = `
		SELECT kcu.column_name
		FROM information_schema.table_constraints tc
		JOIN information_schema.key_column_usage kcu
		  ON tc.constraint_name = kcu.constraint_name
		 AND tc.table_schema = kcu.table_schema
		WHERE tc.table_schema = $1
		  AND tc.table_name = $2
		  AND tc.constraint_type = 'PRIMARY KEY';
	`;
    const res = await client.query(q, { bind: [schema, table] });
    return res.rows.map((r: { column_name: any; }) => r.column_name) as string[];
}

function renderModel(className: string, tableName: string, isView: boolean, columns: ColumnInfo[], pks: string[], decoratorImport: string) {
    const lines: string[] = [];
    lines.push(`import { Table, Column, DataTypes } from '${decoratorImport}';`);
    lines.push('');
    lines.push(`@Table('${tableName}'${isView ? ', view: true' : ''})`);
    lines.push(`export class ${className} {`);
    for (const col of columns) {
        const prop = toCamelCase(col.column_name);
        const tsType = mapPostgresTypeToTs(col.data_type, col.udt_name);
        const nullable = col.is_nullable === 'YES';
        const primary = pks.includes(col.column_name);
        const mapToSApiType = (dt: string): string => {
            const t = dt.toLowerCase();
            if (t.includes('char')) return 'DataTypes.STRING';
            if (t === 'text') return 'DataTypes.STRING';
            if (t.includes('int')) return 'DataTypes.INTEGER';
            if (t === 'double precision') return 'DataTypes.DOUBLE';
            if (t === 'numeric' || t === 'decimal') return 'DataTypes.NUMERIC';
            if (t === 'date') return 'DataTypes.DATE';
            if (t.includes('timestamp')) return 'DataTypes.DATETIME';
            if (t === 'time' || t === 'time without time zone' || t === 'time with time zone') return 'DataTypes.TIME';
            if (t === 'boolean') return 'DataTypes.BOOLEAN';
            if (t === 'json' || t === 'jsonb') return 'DataTypes.JSON';
            return 'DataTypes.STRING';
        };
        const colOpts: string[] = [
            `field: '${col.column_name}'`,
            `type: ${mapToSApiType(col.data_type)}`
        ];

        // include length/precision/scale when present
        if (col.character_maximum_length != null) {
            colOpts.push(`length: ${col.character_maximum_length}`);
        }
        if (col.numeric_precision != null) {
            colOpts.push(`precision: ${col.numeric_precision}`);
        }
        if (col.numeric_scale != null) {
            colOpts.push(`length: ${col.numeric_scale}`);
        }

        if (nullable) colOpts.push('allowNull: true');
        // if (primary) colOpts.push('primary: true');
        if (col.column_default) colOpts.push('hasDefault: true');
        lines.push(`\t@Column({ ${colOpts.join(', ')} })`);
        lines.push(`\t${prop}${nullable ? '?' : ''}: ${tsType};`);
        lines.push('');
    }
    lines.push('}');
    return lines.join('\n');
}

function renderCreationModel(className: string, columns: ColumnInfo[]) {
    const lines: string[] = [];
    lines.push('');
    lines.push(`export class ${className}Creation {`);
    for (const col of columns) {
        const prop = toCamelCase(col.column_name);
        const tsType = mapPostgresTypeToTs(col.data_type, col.udt_name);
        // optional only if column_default exists (per user's requirement)
        const optional = col.column_default ? '?' : '';
        const nullable = col.is_nullable === 'YES';

        // provide length/precision/scale metadata in a concise comment for consumers
        const constraints: string[] = [];
        if (col.character_maximum_length != null) constraints.push(`length=${col.character_maximum_length}`);
        if (col.numeric_precision != null) constraints.push(`precision=${col.numeric_precision}`);
        if (col.numeric_scale != null) constraints.push(`scale=${col.numeric_scale}`);

        lines.push(`\t// original: ${col.data_type}${col.column_default ? `, default: ${col.column_default}` : ''}${nullable ? ', nullable' : ''}${constraints.length ? ', ' + constraints.join(', ') : ''}`);
        lines.push(`\t${prop}${optional}${nullable ? '?' : ''}: ${tsType};`);
        lines.push('');
    }
    lines.push('}');
    return lines.join('\n');
}

async function main() {
    const args = parseArgs();
    const outDir = args.outDir || './generated';
    const schema = args.schema || process.env.PGSCHEMA || 'public';
    const decoratorImport = args.decoratorImports || 'decorators';
    const port = args.port ? parseInt(args.port, 10) : (process.env.PGPORT ? parseInt(process.env.PGPORT, 10) : 5432);


    await generateModels({
        outDir,
        schema,
        decoratorImport,
        port,
        database: args.database || process.env.PGDATABASE,
        host: args.host || process.env.PGHOST,
        user: args.user || process.env.PGUSER,
        password: args.password || process.env.PGPASSWORD
    });

}
export async function generateModels(options: {
    outDir?: string;
    schema?: string;
    decoratorImport?: string;
    host?: string;
    port?: number;
    user?: string;
    password?: string;
    database?: string | Database;
}) {

    const outDir = options.outDir || './generated';
    const schema = options.schema || process.env.PGSCHEMA || 'public';
    const decoratorImport = options.decoratorImport || 'decorators';
    const port = options.port ? options.port : 5432;
    let db: Database;
    if (typeof options.database === 'string') {
        db = createDatabase({
            host: options.host || process.env.PGHOST || 'localhost',
            port,
            user: options.user || process.env.PGUSER || 'postgres',
            password: String(options.password || process.env.PGPASSWORD || ''),
            database: options.database || process.env.PGDATABASE || 'postgres',
            tables: {},
        });
        await db.connect();
    } else if (options.database) {
        db = options.database;
    } else {
        throw new Error('Invalid database option');
    }

    try {
        const tables = await getTables(db, schema);
        await fs.mkdir(outDir, { recursive: true });

        for (const t of tables) {
            const cols = await getColumns(db, schema, t.table_name);
            const pks = await getPrimaryKeys(db, schema, t.table_name);
            const className = toPascalCase(t.table_name);
            const modelSrc = renderModel(className, t.table_name, t.table_type === 'VIEW', cols, pks, decoratorImport);
            const creationSrc = renderCreationModel(className, cols);

            const fileModel = path.join(outDir, `${className}.ts`);
            await fs.writeFile(fileModel, modelSrc + '\n\n' + creationSrc, 'utf-8');

            console.log(`Generated: ${fileModel}`);
        }
    } finally {
        await db.close();
    }
}

if (require.main === module) {
    main().catch(err => {
        console.error('Error generating models:', err);
        process.exit(1);
    });
}
