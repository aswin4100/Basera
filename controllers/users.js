const User = require("../models/user.js");
function wrapAsync(fun){
    return function(req,res,next){
        fun(req,res,next).catch((err)=>{
            next(err);
        })
    }
}
module.exports.signup = (req,res)=>{
    res.render("users/signup.ejs");
}
module.exports.login = wrapAsync(async(req,res)=>{
    const {username,email,password} = req.body;
    const newUser = new User({email,username});
    const registeredUser = await User.register(newUser,password);
    console.log(registeredUser);
    req.login(registeredUser,(err)=>{
        if(err){
        return next(err);
        }
    req.flash("success","user was registerd");
res.redirect(req.session.redirectUrl || "/listings");
    })
    
})
module.exports.finLogin = (req,res)=>{
    res.render("users/login.ejs");
}
module.exports.logout = (req,res)=>{
    req.logout((err)=>{
        if(err){
            return next(err);
        }
        req.flash("success","you successfully logged out");
        res.redirect("/listings");
    });
}
module.exports.logout = async(req,res)=>{
    req.flash("success","Welcome back to Wanderlust!");
    let redirectUrl = res.locals.redirectUrl || "/listings";
    res.redirect(redirectUrl);
}