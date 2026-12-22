# Part 3 – Bug hunt

Original code:

```js
app.post('/api/login', async (req, res) => {
  const user = await db.users.findOne({ email: req.body.email, password: req.body.password });
  if (user) {
    res.cookie('auth', user._id);
    return res.json({ ok: true, user });
  }
  res.json({ ok: false, error: 'Wrong password for ' + req.body.email });
});
```

## Bugs and security problems

1. **Passwords stored in plain text** – the query compares the raw password, so the database holds readable passwords. Store a bcrypt/argon2 hash and compare with `bcrypt.compare`.
2. **NoSQL injection** – `req.body.email`/`password` can be objects like `{"$ne": null}`, which logs in as anyone. Check both are strings first.
3. **Forgeable cookie** – `auth = user._id` is not signed or secret; anyone who knows or guesses an id can set it. Use a signed session/JWT.
4. **Cookie has no flags** – missing `httpOnly`, `secure`, `sameSite`, expiry. Add them (script cannot read it, HTTPS only, no cross-site sending).
5. **Leaks the whole user object** – `res.json({ user })` sends the password (hash) and other private fields. Return only `id` and `email`.
6. **Reflects the email in the error** – `'Wrong password for ' + email` echoes input back (injection risk in the client) and also reveals the account exists (user enumeration). Use one generic message.
7. **Wrong login returns HTTP 200** – should be 401 so clients and monitoring can tell it failed.
8. **No brute-force protection** – unlimited password guesses. Add a login rate limit and lockout.
9. **No error handling** – a database error in an async handler (Express 4) leaves the request hanging or crashes the process. Wrap in try/catch.
10. **No input normalisation/validation** – email case and whitespace are not handled; missing fields hit the database. Validate and lowercase first.
11. **Timing leak** – a missing user returns faster than a wrong password. Always run a hash compare (against a dummy hash if the user is not found).

## Fixed version

```js
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10 });
const DUMMY_HASH = '$2b$12$C6UzMDM.H6dfI/f/IKcEeO5G7r5mYQyZ0b0yq3x6h1sQ1sQ1sQ1sQ'; // any valid bcrypt hash

app.post('/api/login', loginLimiter, async (req, res) => {
  try {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ ok: false, error: 'Email and password are required.' });
    }

    const user = await db.users.findOne({ email: email.trim().toLowerCase() });
    const valid = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);

    if (!user || !valid) {
      return res.status(401).json({ ok: false, error: 'Invalid email or password.' });
    }

    const token = jwt.sign({ sub: String(user._id) }, process.env.SESSION_SECRET, { expiresIn: '8h' });
    res.cookie('auth', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 8 * 60 * 60 * 1000,
    });
    return res.json({ ok: true, user: { id: user._id, email: user.email } });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ ok: false, error: 'Something went wrong.' });
  }
});
```
