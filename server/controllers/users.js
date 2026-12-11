const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/user.js");

const isProd = process.env.NODE_ENV === "production";

const COOKIE_OPTIONS = {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
};

function signTokenAndSetCookie(res, userId) {
    const secret = process.env.JWT_SECRET || process.env.secret;
    const token = jwt.sign({ id: userId }, secret, { expiresIn: "7d" });
    res.cookie("token", token, COOKIE_OPTIONS);
}

module.exports.signup = async (req, res) => {
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
        return res
            .status(400)
            .json({ error: "Username, email, and password are required" });
    }

    const trimmedUsername = username.trim();
    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({
        $or: [{ email: normalizedEmail }, { username: trimmedUsername }],
    });
    if (existingUser) {
        return res
            .status(409)
            .json({ error: "Username or email is already registered" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = new User({
        username: trimmedUsername,
        email: normalizedEmail,
        password: hashedPassword,
    });

    await newUser.save();
    signTokenAndSetCookie(res, newUser._id);

    return res.status(201).json({
        user: {
            _id: newUser._id,
            username: newUser.username,
            email: newUser.email,
        },
    });
};

module.exports.login = async (req, res) => {
    const { email, username, password } = req.body;

    if ((!email && !username) || !password) {
        return res
            .status(400)
            .json({ error: "Email or username and password are required" });
    }

    const query = email
        ? { email: email.trim().toLowerCase() }
        : {
              $or: [
                  { username: username.trim() },
                  { email: username.trim().toLowerCase() },
              ],
          };

    const user = await User.findOne(query);
    if (!user) {
        return res.status(401).json({ error: "Invalid credentials" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
        return res.status(401).json({ error: "Invalid credentials" });
    }

    signTokenAndSetCookie(res, user._id);

    return res.status(200).json({
        user: {
            _id: user._id,
            username: user.username,
            email: user.email,
        },
    });
};

module.exports.logout = (req, res) => {
    res.clearCookie("token", {
        httpOnly: true,
        secure: isProd,
        sameSite: isProd ? "none" : "lax",
    });
    return res.status(200).json({ message: "Logged out successfully" });
};

module.exports.me = (req, res) => {
    return res.status(200).json({
        user: {
            _id: req.user._id,
            username: req.user.username,
            email: req.user.email,
        },
    });
};
