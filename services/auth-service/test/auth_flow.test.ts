
import { describe, expect, test } from "bun:test";
import { apiPool } from "../db/api";

const BASE_URL = "http://localhost:3001/auth";
let schoolId: string;
let adminToken: string;
let userId: string;
let activationToken: string;

const adminEmail = `admin-${Date.now()}@test.com`;
const userEmail = `user-${Date.now()}@test.com`;

describe("Auth Service Flow (With DB backdoor)", () => {

    test("1. Register School", async () => {
        const res = await fetch(`${BASE_URL}/schools`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                schoolName: "Test School",
                name: "Admin User",
                adminEmail: adminEmail,
                adminPassword: "password123"
            })
        });

        expect(res.status).toBe(201);

        // Backdoor: Get school_id from DB
        const rows = await apiPool`SELECT school_id FROM users WHERE email = ${adminEmail} AND role = 'ADMIN'`;
        if (rows.length === 0) throw new Error("Admin not found in DB");
        schoolId = rows[0].school_id;
        console.log("Got School ID:", schoolId);
    });

    test("2. Login Admin", async () => {
        const res = await fetch(`${BASE_URL}/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                email: adminEmail,
                password: "password123",
                school_id: schoolId
            })
        });

        const data = await res.json();
        expect(res.status).toBe(200);
        expect(data.accessToken).toBeDefined();
        adminToken = data.accessToken;
    });

    test("3. Provision User", async () => {
        const res = await fetch(`${BASE_URL}/users`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${adminToken}`
            },
            body: JSON.stringify({
                email: userEmail,
                role: "FACULTY"
            })
        });

        const data = await res.json();
        expect(res.status).toBe(201);

        // Get activation token from DB
        const rows = await apiPool`
            SELECT u.id, ua.token 
            FROM users u
            JOIN user_activations ua ON u.id = ua.user_id
            WHERE u.email = ${userEmail}
        `;
        if (rows.length === 0) throw new Error("User activation not found");
        userId = rows[0].id;
        activationToken = rows[0].token;
        console.log("Got Activation Token:", activationToken);
    });

    test("4. Activate User", async () => {
        const res = await fetch(`${BASE_URL}/activate/${activationToken}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                name: "Faculty User",
                password: "newpassword456"
            })
        });

        expect(res.status).toBe(200);
    });

    test("5. Login New User", async () => {
        const res = await fetch(`${BASE_URL}/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                email: userEmail,
                password: "newpassword456",
                school_id: schoolId
            })
        });

        const data = await res.json();
        if (res.status !== 200) {
            console.log("Login User Failed:", data);

            // Debug DB
            const u = await apiPool`SELECT * FROM users WHERE email = ${userEmail}`;
            console.log("User in DB:", u[0]);
        }
        expect(res.status).toBe(200);
    });
});
