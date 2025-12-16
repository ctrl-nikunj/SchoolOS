import { SQL } from "bun";

export const apiPool = new SQL({
    adapter: "postgres",
    hostname: process.env.DATABASE_HOSTNAME,
    port: Number(process.env.DATABASE_PORT),
    database: process.env.DATABASE_NAME,
    username: process.env.DATABASE_USERNAME,
    password: process.env.DATABASE_PASSWORD,
    max: 20,
    idleTimeout: 30,
});
console.log("Database connection successful");


