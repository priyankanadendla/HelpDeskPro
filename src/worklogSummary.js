function summarizeWorklogs(entries = []) {
 if (!Array.isArray(entries)) throw new TypeError('Worklogs must be an array.');
 const valid=entries.map(entry=>{const minutes=Number(entry&&entry.minutes);if(!Number.isFinite(minutes)||minutes<0)throw new TypeError('Worklog minutes must be non-negative.');return {minutes,billable:entry.billable===true,agentId:entry.agentId==null?null:String(entry.agentId)};});
 const totalMinutes=valid.reduce((sum,x)=>sum+x.minutes,0),billableMinutes=valid.filter(x=>x.billable).reduce((sum,x)=>sum+x.minutes,0),byAgent={};
 for(const entry of valid)if(entry.agentId!==null)byAgent[entry.agentId]=(byAgent[entry.agentId]||0)+entry.minutes;
 return {entries:valid.length,totalMinutes,billableMinutes,nonBillableMinutes:totalMinutes-billableMinutes,byAgent};
}
module.exports={summarizeWorklogs};