
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../database');
const { SECRET, auth } = require('../middleware');
const { createRateLimiter } = require('../rateLimit');

const authLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 20 });
router.post('/register', authLimiter,(req,res)=>{const{name,email,password}=req.body;if(!name||!email||!password||password.length<6)return res.status(400).json({error:'Name, valid email and password (6+ characters) required.'});try{const r=db.prepare('INSERT INTO users(name,email,password) VALUES(?,?,?)').run(name.trim(),email.toLowerCase().trim(),bcrypt.hashSync(password,10));const user={id:r.lastInsertRowid,name,email:email.toLowerCase(),role:'user'};res.status(201).json({user,token:jwt.sign(user,SECRET,{expiresIn:'7d'})})}catch{res.status(409).json({error:'Email already registered.'})}});
router.post('/login', authLimiter,(req,res)=>{const u=db.prepare('SELECT * FROM users WHERE email=?').get((req.body.email||'').toLowerCase().trim());if(!u||!bcrypt.compareSync(req.body.password||'',u.password))return res.status(401).json({error:'Invalid email or password.'});const user={id:u.id,name:u.name,email:u.email,role:u.role};res.json({user,token:jwt.sign(user,SECRET,{expiresIn:'7d'})})});
router.get('/me',auth,(req,res)=>res.json({user:req.user}));module.exports=router;
