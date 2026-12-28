
const jwt=require('jsonwebtoken');
const SECRET=process.env.JWT_SECRET||'local_development_secret_change_me';
function auth(req,res,next){try{const h=req.headers.authorization||'';if(!h.startsWith('Bearer '))throw Error();req.user=jwt.verify(h.slice(7),SECRET);next()}catch{res.status(401).json({error:'Please sign in again.'})}}
function admin(req,res,next){if(req.user.role!=='admin')return res.status(403).json({error:'Admin access required.'});next()}
module.exports={auth,admin,SECRET};
