
require('dotenv').config();
const express=require('express'),cors=require('cors'),path=require('path');
const db=require('./src/database'),authRoutes=require('./src/routes/auth'),appRoutes=require('./src/routes/app');
const app=express();app.use(cors());app.use(express.json());app.use(express.static(path.join(__dirname,'public')));
app.get('/api/health',(req,res)=>res.json({status:'ok',app:'HelpDesk Pro API'}));
app.use('/api/auth',authRoutes);app.use('/api',appRoutes);
app.use((err,req,res,next)=>{console.error(err);res.status(500).json({error:'Unexpected server error.'})});
app.listen(process.env.PORT||4300,()=>console.log('HelpDesk Pro running at http://localhost:'+ (process.env.PORT||4300)));
