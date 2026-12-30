import { fake } from "./keys";
import { RuleId } from "@/scanner/types";
import type { Sample } from "./types";

/** An Express API, where checks sit on routers in other files. */
export const express: Sample = {
  name: "Express API",
  files: {
    "server.js": `const express = require("express");
const rateLimit = require("express-rate-limit");
const { requireAuth, requireAdmin } = require("./middleware/auth");
const posts = require("./routes/posts");
const adminRoutes = require("./routes/admin");
const users = require("./routes/users");

const app = express();
app.use(express.json());
app.use("/auth", rateLimit({ windowMs: 60000, max: 5 }));
app.use("/posts", posts);
app.use("/admin", requireAuth, requireAdmin, adminRoutes);
app.use("/users", users);

app.post("/auth/login", async (req, res) => {
  const { email, password } = req.body;
  if (typeof email !== "string" || typeof password !== "string") return res.sendStatus(400);
  const user = await User.findOne({ email });
  if (!user || !(await bcrypt.compare(password, user.hash))) return res.sendStatus(401);
  res.json({ token: jwt.sign({ id: user.id }, process.env.JWT_SECRET) });
});
app.listen(3000);
`,
    "middleware/auth.js": `const jwt = require("jsonwebtoken");
exports.requireAuth = (req, res, next) => {
  try { req.user = jwt.verify(req.headers.authorization, process.env.JWT_SECRET); next(); } catch { res.sendStatus(401); }
};
exports.requireAdmin = (req, res, next) => (req.user.admin ? next() : res.sendStatus(403));
`,
    "routes/posts.js": `const router = require("express").Router();
const { requireAuth } = require("../middleware/auth");
const controller = require("../controllers/posts");
router.get("/", controller.list);
router.post("/", requireAuth, controller.create);
router.delete("/:id", controller.remove);
module.exports = router;
`,
    "controllers/posts.js": `const Post = require("../models/post");
exports.list = async (req, res) => res.json(await Post.find({ published: true }));
exports.create = async (req, res) => res.json(await Post.create(req.body));
exports.remove = async (req, res) => { await Post.findByIdAndDelete(req.params.id); res.sendStatus(204); };
`,
    "routes/admin.js": `const express = require("express");
const router = express.Router();
router.delete("/users/:id", async (req, res) => { await User.findByIdAndDelete(req.params.id); res.sendStatus(204); });
module.exports = router;
`,
    "routes/users.js": `const express = require("express");
const router = express.Router();
const { pool } = require("../db");
router.get("/:id", async (req, res) => {
  const { rows } = await pool.query("SELECT * FROM users WHERE id = " + req.params.id);
  res.json(rows[0]);
});
router.get("/:id/safe", async (req, res) => {
  const { rows } = await pool.query("SELECT name FROM users WHERE id = $1", [req.params.id]);
  res.json(rows[0]);
});
module.exports = router;
`,
    "db.js": `const { Pool } = require("pg");
exports.pool = new Pool({ connectionString: process.env.DATABASE_URL });
`,
    "deploy.sh": `export AWS_ACCESS_KEY_ID=${fake.aws}\naws s3 sync . s3://bucket\n`,
  },
  planted: [
    [RuleId.LiveKey, "deploy.sh"],
    [RuleId.ReadOpen, "routes/posts.js"],
    [RuleId.WriteOpen, "routes/posts.js"],
    [RuleId.LimitPublic, "routes/posts.js"],
    [RuleId.BodyPassthrough, "routes/posts.js"],
    [RuleId.ReadOpen, "routes/users.js"],
    [RuleId.ReadOpen, "routes/users.js"],
    [RuleId.SqlInjection, "routes/users.js"],
  ],
};
