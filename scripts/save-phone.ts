import { companyDatabase } from "@/company/database";

/** `npm run phone -- "<Full Name>" <number>` saves where a worker gets their texts. Ask the person first. */
const [name, phone] = process.argv.slice(2);
const db = companyDatabase();
if (!db) throw new Error("Set COMPANY_DATABASE_URL first.");
if (!name || !phone) throw new Error('Write it like this: npm run phone -- "Full Name" number-with-country-code');

const found = await db.query("select id from workers where name = $1", [name]);
if (found.length !== 1) throw new Error(found.length ? `There are ${found.length} workers called ${name}.` : `There is no ${name} among the workers.`);
await db.query("insert into worker_phones (worker_id, phone) values ($1, $2) on conflict (worker_id) do update set phone = excluded.phone", [found[0].id, phone.replace(/[\s()-]/g, "")]);
console.log(`${name} will get texts on this number.`);
process.exit(0);
