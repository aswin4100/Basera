const jwt = require("jsonwebtoken");
const User = require("./models/user.js");

module.exports.isLoggedIn = async (req, res, next) => {
    try {
        const token = req.cookies && req.cookies.token;
        if (!token) {
            return res.status(401).json({ error: "Authentication required" });
        }

        const secret = process.env.JWT_SECRET || process.env.secret;
        const decoded = jwt.verify(token, secret);

        const user = await User.findById(decoded.id).select("_id username email");
        if (!user) {
            return res.status(401).json({ error: "Invalid or expired token" });
        }

        req.user = user;
        next();
    } catch (err) {
        return res.status(401).json({ error: "Invalid or expired token" });
    }
};
