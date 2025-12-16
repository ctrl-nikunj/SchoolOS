import { SQL } from "bun";

export const workerPool = new SQL({
    adapter: "postgres",
    hostname: process.env.DATABASE_HOSTNAME,
    port: Number(process.env.DATABASE_PORT),
    database: process.env.DATABASE_NAME,
    username: process.env.DATABASE_USERNAME,
    password: process.env.DATABASE_PASSWORD,
    max: 5,
    idleTimeout: 60,
});
console.log("Database connection successful");


