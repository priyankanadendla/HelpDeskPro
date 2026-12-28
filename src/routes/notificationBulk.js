const router=require('express').Router();const db=require('../database');const {auth}=require('../middleware');
router.patch('/notifications/read-all',auth,(req,res)=>{const result=db.prepare('UPDATE notifications SET read_at=CURRENT_TIMESTAMP WHERE user_id=? AND read_at IS NULL').run(req.user.id);return res.json({updated:result.changes});});
module.exports=router;