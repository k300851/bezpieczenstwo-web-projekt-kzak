require("dotenv").config();

const express = require("express")
const cors = require("cors");
const jwt = require("jsonwebtoken");
const jwksClient = require("jwks-rsa");
const { Pool } = require("pg")

const app = express()

app.use(express.json())
app.use(cors({
    origin: "http://localhost:5173",
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
}));

const KEYCLOAK_BASE_URL = process.env.KEYCLOAK_BASE_URL;
const KEYCLOAK_REALM = process.env.KEYCLOAK_REALM;
const ISSUER = `${KEYCLOAK_BASE_URL}/realms/${KEYCLOAK_REALM}`;

const PORT = 3000

const pool = new Pool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD
})

const jwks = jwksClient({
    jwksUri: `${ISSUER}/protocol/openid-connect/certs`
});


function getSigningKey(header, callback) {
    jwks.getSigningKey(header.kid, (err, key) => {
        if (err) {
            return callback(err);
        }

        callback(null, key.getPublicKey());
    });
}

function requireAuth(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
        return res.status(401).json({ message: "Brak nagłówka Authorization" });
    }

    const token = authHeader.split(" ")[1];

    jwt.verify(token, getSigningKey, {
        issuer: ISSUER
    }, (err, decoded) => {
        if (err) {
            return res.status(401).json({
                message: "Nieprawidłowy token",
                error: err.message
            });
        }

        req.user = decoded;
        next();
    });
}

function requireRole(role) {
    return (req, res, next) => {
        const roles = req.user.realm_access?.roles || [];

        if (!roles.includes(role)) {
            return res.status(403).json({
                message: `Brak wymaganej roli: ${role}`
            });
        }

        next();
    };
}

app.get("/api/tickets", requireAuth, async (req, res) => {
    const email = req.user.email
    const result = await pool.query("SELECT * FROM tickets WHERE email = $1", [email])
    res.json(result.rows)
})

app.get("/api/tickets/count", requireAuth, async (req, res) => {
    const email = req.user.email
    const result = await pool.query("SELECT COUNT(*) FROM tickets WHERE email = $1", [email])
    res.json(result.rows)
})

app.delete("/api/tickets/:id", requireAuth, async (req, res) => {
    const email = req.user.email
    const { id } = req.params
    const result = await pool.query("SELECT * FROM tickets WHERE email = $1 AND id = $2", [email, id])
    if (result.rowCount === 0) {
        return res.status(400).json({ message: "Brak zgłoszenia lub uprawnień" })
    }

    const result2 = pool.query("DELETE FROM tickets WHERE email = $1 AND id = $2", [email, id])
    res.json({ message: "Deleted" })
})

app.put("/api/tickets/:id", requireAuth, async (req, res) => {
    const email = req.user.email
    const { id } = req.params
    const { description } = req.body
    const result = await pool.query("SELECT * FROM tickets WHERE email = $1 AND id = $2", [email, id])
    if (result.rowCount === 0) {
        return res.status(400).json({ message: "Brak zgłoszenia lub uprawnień" })
    }

    const result2 = pool.query("UPDATE tickets SET description = $1 WHERE email = $2 AND id = $3", [description, email, id])
    res.json({ message: "Updated" })
})

app.get("/api/admin/tickets", requireAuth, requireRole("admin"), async (req, res) => {
    const result = await pool.query("SELECT * FROM tickets")
    res.json(result.rows)
})

app.post("/api/tickets", requireAuth, async (req, res) => {
    const email = req.user.email
    const { description } = req.body || {}
    if (!description) {
        return res.status(400).json({ message: "Brak description" })
    }
    const result = await pool.query("INSERT INTO tickets (description, email) VALUES ($1, $2) RETURNING *", [description, email])
    res.status(201).json(result.rows)
})

app.get("/api/health", async (req, res) => {
    res.status(200).json({
        status: "ok",
    })
})

async function initDatabase() {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS tickets (
            id SERIAL PRIMARY KEY,
            description TEXT NOT NULL,
            email TEXT NOT NULL
        )
        `)
}

async function startServer() {
    try {
        app.listen(PORT, () => {
            console.log("server works")
        })
    } catch (err) {
        console.log("Error:", err)
        process.exit(1)
    }
}

initDatabase().catch(err => {
    console.log(err)
    process.exit(1)
})

startServer()